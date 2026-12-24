import { computed, Service, signal } from '@angular/core';

import { Product } from '@products/interfaces/product.type';
import { ContentOrder, UUID } from '../interfaces/order.interface';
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

/** Pedido en preparación de cada mesa; cambiar de mesa no pierde lo elegido en las demás. */
@Service()
export class OrderCartService {
  private readonly cartsByTable = signal<ReadonlyMap<number, CartItem[]>>(new Map());
  /** Comentario de un pedido que no se pudo guardar; dura lo que duren sus productos. */
  private readonly commentsByTable = new Map<number, string>();
  private readonly currentTableId = signal<number | null>(null);

  readonly cartItems = computed(() => {
    const tableId = this.currentTableId();
    return tableId === null ? [] : (this.cartsByTable().get(tableId) ?? []);
  });

  readonly totalItems = computed(() =>
    this.cartItems().reduce((total, { quantity }) => total + quantity, 0),
  );

  /** Los precios ya incluyen IGV. */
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

  setCurrentTable(tableId: number) {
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
  takeCart(tableId: number): CartItem[] {
    const items = this.cartsByTable().get(tableId) ?? [];
    this.setItems([], tableId);
    return items;
  }

  restoreCart(tableId: number, items: CartItem[], comment: string) {
    this.setItems(items, tableId);
    this.commentsByTable.set(tableId, comment);
  }

  /** Tras un choque con los cambios de otra persona solo se conservan los productos agregados. */
  restoreAdded(tableId: number, items: CartItem[]) {
    this.setItems(items.filter(({ orderId }) => !orderId), tableId);
  }

  restoredComment(tableId: number): string {
    return this.commentsByTable.get(tableId) ?? '';
  }

  private find(productId: number): CartItem | undefined {
    return this.cartItems().find(({ product }) => product.id === productId);
  }

  private setItems(items: CartItem[], tableId = this.currentTableId()) {
    if (tableId === null) return;
    if (items.length === 0) this.commentsByTable.delete(tableId);
    this.cartsByTable.update((carts) => new Map(carts).set(tableId, items));
  }
}

function toItem(product: Product, quantity: number): CartItem {
  return { product, quantity, subtotal: product.price * quantity };
}
