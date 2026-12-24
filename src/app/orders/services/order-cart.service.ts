import { computed, Service, signal } from '@angular/core';

import { Product } from '@products/interfaces/product.type';
import { UUID } from '../interfaces/order.interface';
import { orderTotal, splitIgv } from '../utils/order-pricing';

export interface CartItem {
  product: Product;
  quantity: number;
  subtotal: number;
  servedQuantity?: number;
  orderId?: UUID;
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

  /** Los precios incluyen IGV: subtotal e impuesto son un desglose del total. */
  readonly total = computed(() =>
    orderTotal(
      this.cartItems().map(({ product, quantity }) => ({
        typeName: product.productTypeName,
        quantity,
        unitPrice: product.price,
      })),
    ),
  );
  readonly subtotal = computed(() => splitIgv(this.total()).subtotal);
  readonly tax = computed(() => splitIgv(this.total()).igv);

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

  /** Coloca una línea de un pedido ya guardado; si se editó y no se pudo guardar, respeta esa cantidad. */
  setOrderedProduct(product: Product, quantity: number, servedQuantity: number, orderId: UUID) {
    if (quantity <= 0) return;
    const current = this.find(product.id);
    const wanted =
      current?.orderId === orderId ? Math.max(current.quantity, servedQuantity) : quantity;
    const item = { ...toItem(product, wanted), servedQuantity, orderId };
    this.setItems(
      current
        ? this.cartItems().map((current) => (current.product.id === product.id ? item : current))
        : [...this.cartItems(), item],
    );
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
