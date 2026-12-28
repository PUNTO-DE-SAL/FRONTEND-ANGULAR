import { TitleCasePipe } from '@angular/common';
import {
  Component,
  computed,
  effect,
  inject,
  input,
  linkedSignal,
  output,
  untracked,
} from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { form, FormField, maxLength } from '@angular/forms/signals';

import { Product } from '@products/interfaces/product.type';
import { ProductService } from '@products/services/product.service';
import { LoadErrorComponent } from '@shared/components/load-error/load-error.component';
import { Table, TableStatus } from '@src/app/tables/interfaces/table.interface';
import { ContentOrder, RequestOrder } from '../../../interfaces/order.interface';
import { OrderMapper } from '../../../mapper/order.mapper';
import { cartKey, OrderCartService } from '../../../services/order-cart.service';
import { OrderSummaryItemComponent } from './order-summary-item/order-summary-item.component';
import { OrderSummaryTotalComponent } from './order-summary-total/order-summary-total.component';
import { SkeletonComponent } from '@shared/components/skeleton/skeleton.component';

const TABLE_STATUS_LABELS: Record<TableStatus, string> = {
  [TableStatus.AVAILABLE]: 'Disponible',
  [TableStatus.OCCUPIED]: 'Ocupada',
  [TableStatus.RESERVED]: 'Reservada',
};

@Component({
  selector: 'app-order-summary',
  imports: [
    SkeletonComponent,
    OrderSummaryItemComponent,
    OrderSummaryTotalComponent,
    TitleCasePipe,
    FormField,
    LoadErrorComponent,
  ],
  templateUrl: './order-summary.component.html',
})
export class OrderSummaryComponent {
  private readonly cart = inject(OrderCartService);
  private readonly productService = inject(ProductService);

  /** `null`: pedido para llevar. */
  readonly selectedTable = input.required<Table | null>();
  /** Pedido que se está modificando; sin él se crea uno nuevo. */
  readonly activeOrder = input<ContentOrder | null>(null);
  readonly save = output<RequestOrder>();

  protected readonly cartItems = this.cart.cartItems;
  protected readonly totalItems = this.cart.totalItems;
  protected readonly tableStatus = computed(() => {
    const table = this.selectedTable();
    return table ? (TABLE_STATUS_LABELS[table.status] ?? 'Desconocido') : '';
  });

  /** Recargar el mismo pedido no debe pisar lo que se está editando: solo importa cuál es. */
  private readonly orderId = computed(() => this.activeOrder()?.id);

  /** Depende de la mesa y el pedido, no del comentario guardado: si cambia no debe pisar lo escrito. */
  protected readonly comment = linkedSignal(() => {
    const key = cartKey({ tableId: this.selectedTable()?.id }, this.orderId());
    const saved = this.orderId() ? (untracked(this.activeOrder)?.comment ?? '') : '';
    return untracked(() => this.cart.restoredComment(key)) || saved;
  });
  protected readonly commentField = form(this.comment, (comment) => maxLength(comment, 200));

  /** A nombre de quién es el pedido para llevar. */
  protected readonly customerName = linkedSignal(() =>
    this.orderId()
      ? (untracked(this.activeOrder)?.customerName ?? '')
      : untracked(this.cart.takeawayName),
  );
  protected readonly nameField = form(this.customerName, (name) => maxLength(name, 100));
  protected readonly needsName = computed(() => !this.selectedTable() && !this.customerName().trim());

  protected readonly orderedProducts = rxResource<Product[], ContentOrder | undefined>({
    params: () => (this.orderId() ? (untracked(this.activeOrder) ?? undefined) : undefined),
    stream: ({ params: order }) =>
      this.productService.fetchProductsByIds(order.productOrders.map(({ productId }) => productId)),
  });

  /** Guardar un pedido a medio cargar borraría los productos que faltan. */
  protected readonly canSave = computed(
    () =>
      this.cartItems().length > 0 &&
      !this.needsName() &&
      (!this.orderId() || this.orderedProducts.hasValue()),
  );

  /** Versión del pedido que se cargó en el carrito, no la última que llegó. */
  private revision?: number;

  constructor() {
    // El carrito es compartido entre mesas: se rellena cuando llegan los productos del pedido
    effect(() => {
      if (!this.orderedProducts.hasValue()) return;
      const products = new Map(this.orderedProducts.value().map((product) => [product.id, product]));
      untracked(() => this.fillCart(products));
    });
  }

  private fillCart(products: Map<number, Product>) {
    const order = this.activeOrder();
    if (!order) return;
    this.revision = order.revision;
    this.cart.loadOrder(order, products);
  }

  protected onSave() {
    if (!this.canSave()) return;
    this.save.emit({
      comment: this.comment(),
      revision: this.orderId() ? this.revision : undefined,
      // El backend asigna al empleado de la sesión
      orderEmployees: [],
      productOrders: OrderMapper.mapCartItemsToRequestProductsOrder(
        this.orderId(),
        this.cartItems(),
      ),
      ...this.destination(),
    });
  }

  private destination(): Pick<RequestOrder, 'tableId' | 'customerName'> {
    const table = this.selectedTable();
    return table ? { tableId: table.id } : { customerName: this.customerName().trim() };
  }

  protected onUpdateQuantity(productId: number, quantity: number) {
    this.cart.updateQuantity(productId, quantity);
  }

  protected onRemoveItem(productId: number) {
    this.cart.removeProduct(productId);
  }
}
