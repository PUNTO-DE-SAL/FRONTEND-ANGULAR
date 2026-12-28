import { computed, effect, Service, signal } from '@angular/core';

import { Product } from '@products/interfaces/product.type';
import { ContentOrder, RequestOrder, UUID } from '../interfaces/order.interface';
import { orderTotal } from '../utils/order-pricing';

export interface CartItem {
  product: Product;
  quantity: number;
  subtotal: number;
  servedQuantity?: number;
  orderId?: UUID;
  /** Versión del pedido de la que salió esta línea. */
  revision?: number;
}

/** Un carrito por mesa, uno para el pedido nuevo para llevar y uno por cada pedido para llevar que se modifica. */
export type CartKey = number | string;
export const TAKEAWAY_CART = 'para-llevar';

export function cartKey({ tableId }: Pick<RequestOrder, 'tableId'>, orderId?: UUID): CartKey {
  return tableId ?? orderId ?? TAKEAWAY_CART;
}

interface StoredCarts {
  savedAt: number;
  carts: [tableId: CartKey, items: CartItem[]][];
  comments: [tableId: CartKey, comment: string][];
  unconfirmed: CartKey[];
  takeawayName?: string;
}

const STORAGE_KEY = 'pds-carts';
/** Lo que quedó de ayer no debe aparecer en una mesa de hoy. */
const STORAGE_TTL_MS = 6 * 60 * 60 * 1000;

/**
 * Pedido en preparación de cada mesa; cambiar de mesa no pierde lo elegido en las demás.
 * Sobrevive a recargar la página. Es de cada pestaña: dos abiertas no se pisan.
 */
@Service()
export class OrderCartService {
  private readonly cartsByTable = signal<ReadonlyMap<CartKey, CartItem[]>>(new Map());
  /** Comentario de un pedido que no se pudo guardar; dura lo que duren sus productos. */
  private readonly commentsByTable = signal<ReadonlyMap<CartKey, string>>(new Map());
  /** Mesas cuyo pedido nuevo se envió y no se sabe si llegó. */
  private readonly unconfirmed = signal<ReadonlySet<CartKey>>(new Set());
  private readonly sending = signal<ReadonlySet<CartKey>>(new Set());
  /** Mesas con un pedido enviándose: hasta la respuesta no se pueden tocar. */
  readonly sendingTables = this.sending.asReadonly();
  /** A nombre de quién es el pedido nuevo para llevar que no se pudo guardar. */
  private readonly unsavedName = signal('');
  readonly takeawayName = this.unsavedName.asReadonly();
  private readonly currentTableId = signal<CartKey | null>(null);

  readonly cartItems = computed(() => {
    const tableId = this.currentTableId();
    return tableId === null ? [] : (this.cartsByTable().get(tableId) ?? []);
  });

  readonly totalItems = computed(() =>
    this.cartItems().reduce((total, { quantity }) => total + quantity, 0),
  );

  /** Suma de todas las líneas, sin descontar las entradas incluidas. */
  readonly linesTotal = computed(() =>
    this.cartItems().reduce((sum, { subtotal }) => sum + subtotal, 0),
  );

  /** Lo que se cobra. */
  readonly total = computed(() =>
    orderTotal(
      this.cartItems().map(({ product, quantity }) => ({
        typeName: product.productTypeName,
        quantity,
        unitPrice: product.price,
      })),
    ),
  );

  /** Mesas con productos elegidos y todavía sin guardar. */
  readonly pendingTables = computed(
    () =>
      new Set([...this.cartsByTable()].filter(([, items]) => items.length > 0).map(([id]) => id)),
  );

  constructor() {
    this.restoreFromStorage();
    effect(() => this.saveToStorage());
  }

  setCurrentTable(tableId: CartKey) {
    this.currentTableId.set(tableId);
  }

  addProduct(product: Product) {
    const item = this.find(product.id);
    if (item) this.updateQuantity(product.id, item.quantity + 1);
    else this.setItems([...this.cartItems(), toItem(product, 1)]);
  }

  /**
   * Coloca las líneas de un pedido guardado, con el precio y el tipo que tenían al pedirse.
   * Si se editaron y no se pudo guardar respeta esas cantidades, salvo que otra persona haya
   * cambiado el pedido: entonces vale lo guardado y solo se conservan los productos nuevos.
   */
  loadOrder({ id: orderId, revision, productOrders }: ContentOrder, products: Map<number, Product>) {
    const cart = this.cartItems().filter(
      (item) => !item.orderId || (item.orderId === orderId && item.revision === revision),
    );
    const lines = productOrders.flatMap((line) => {
      const product = products.get(line.productId);
      if (!product || line.quantity <= 0) return [];
      const edited = cart.find((item) => item.product.id === line.productId && item.orderId);
      const { unitPrice: price, productTypeName, servedQuantity } = line;
      const quantity = edited ? Math.max(edited.quantity, servedQuantity) : line.quantity;
      return { ...toItem({ ...product, price, productTypeName }, quantity), servedQuantity, orderId, revision };
    });
    const loaded = new Set(lines.map(({ product }) => product.id));
    this.setItems([...lines, ...cart.filter(({ product }) => !loaded.has(product.id))]);
  }

  /** Lo ya servido no se puede quitar. */
  updateQuantity(productId: number, quantity: number) {
    const item = this.find(productId);
    if (!item || quantity < (item.servedQuantity ?? 0)) return;

    this.setItems(
      quantity <= 0
        ? this.cartItems().filter(({ product }) => product.id !== productId)
        : this.cartItems().map((current) =>
            current === item
              ? { ...item, quantity, subtotal: item.product.price * quantity }
              : current,
          ),
    );
  }

  removeProduct(productId: number) {
    this.updateQuantity(productId, 0);
  }

  /** Vacía el carrito de la mesa y devuelve lo que tenía, por si hay que restaurarlo. */
  takeCart(tableId: CartKey): CartItem[] {
    const items = this.cartsByTable().get(tableId) ?? [];
    this.setItems([], tableId);
    return items;
  }

  restoreCart(tableId: CartKey, items: CartItem[], comment: string) {
    this.setItems(items, tableId);
    this.commentsByTable.update((comments) => new Map(comments).set(tableId, comment));
  }

  /** El carrito queda guardado hasta la respuesta: recargar la página a mitad del envío no lo pierde. */
  startSending(
    { tableId, comment, customerName }: { tableId: CartKey; comment: string; customerName?: string },
    isNew: boolean,
  ) {
    if (tableId === TAKEAWAY_CART) this.unsavedName.set(customerName ?? '');
    this.restoreCart(tableId, this.cartsByTable().get(tableId) ?? [], comment);
    if (isNew) this.unconfirmed.update((tables) => new Set(tables).add(tableId));
    this.sending.update((tables) => new Set(tables).add(tableId));
  }

  /** `answered`: el servidor respondió, aunque fuera para rechazarlo. */
  finishSending(tableId: CartKey, answered: boolean) {
    this.sending.update((tables) => without(tables, tableId));
    if (answered) this.unconfirmed.update((tables) => without(tables, tableId));
  }

  /** Vacía el carrito si `order` es el pedido que se envió sin recibir respuesta. */
  confirmSent(tableId: CartKey, order: ContentOrder): boolean {
    if (!this.unconfirmed().has(tableId) || this.sending().has(tableId)) return false;
    const items = this.cartsByTable().get(tableId) ?? [];
    const saved = new Map(order.productOrders.map((line) => [line.productId, line.quantity]));
    const isSame =
      items.length === saved.size &&
      items.every(({ product, quantity }) => saved.get(product.id) === quantity);
    if (isSame) this.takeCart(tableId);
    return isSame;
  }

  /** Lo editado de un pedido guardado no debe pasar a un pedido nuevo de la misma mesa. */
  discardEdited(tableId: CartKey) {
    if (this.cartsByTable().get(tableId)?.some(({ orderId }) => orderId)) this.takeCart(tableId);
  }

  /** Tras un choque con los cambios de otra persona solo se conservan los productos agregados. */
  restoreAdded(tableId: CartKey, items: CartItem[]) {
    this.setItems(items.filter(({ orderId }) => !orderId), tableId);
  }

  restoredComment(tableId: CartKey): string {
    return this.commentsByTable().get(tableId) ?? '';
  }

  private find(productId: number): CartItem | undefined {
    return this.cartItems().find(({ product }) => product.id === productId);
  }

  private setItems(items: CartItem[], tableId = this.currentTableId()) {
    if (tableId === null) return;
    if (items.length === 0) {
      this.commentsByTable.update(
        (comments) => new Map([...comments].filter(([id]) => id !== tableId)),
      );
      this.unconfirmed.update((tables) => without(tables, tableId));
      if (tableId === TAKEAWAY_CART) this.unsavedName.set('');
    }
    this.cartsByTable.update((carts) => new Map(carts).set(tableId, items));
  }

  private saveToStorage() {
    const stored: StoredCarts = {
      savedAt: Date.now(),
      carts: [...this.cartsByTable()].filter(([, items]) => items.length > 0),
      comments: [...this.commentsByTable()],
      unconfirmed: [...this.unconfirmed()],
      takeawayName: this.unsavedName(),
    };
    try {
      if (stored.carts.length > 0) sessionStorage.setItem(STORAGE_KEY, JSON.stringify(stored));
      else sessionStorage.removeItem(STORAGE_KEY);
    } catch {
      // Sin espacio o bloqueado: el carrito sigue en memoria
    }
  }

  private restoreFromStorage() {
    try {
      const stored: StoredCarts | null = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? 'null');
      if (!stored || Date.now() - stored.savedAt > STORAGE_TTL_MS) return;
      const carts = new Map(stored.carts);
      const comments = new Map(stored.comments);
      const unconfirmed = new Set(stored.unconfirmed);
      this.cartsByTable.set(carts);
      this.commentsByTable.set(comments);
      this.unconfirmed.set(unconfirmed);
      this.unsavedName.set(stored.takeawayName ?? '');
    } catch {
      // Dañado o de una versión anterior: se empieza de cero
    }
  }
}

function without(tables: ReadonlySet<CartKey>, tableId: CartKey): ReadonlySet<CartKey> {
  return new Set([...tables].filter((id) => id !== tableId));
}

function toItem(product: Product, quantity: number): CartItem {
  return { product, quantity, subtotal: product.price * quantity };
}
