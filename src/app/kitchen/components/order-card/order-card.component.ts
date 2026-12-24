import { DatePipe, TitleCasePipe } from '@angular/common';
import { Component, computed, input, linkedSignal, output, signal } from '@angular/core';

import { ContentOrder, OrderStatus, ProductOrder, UUID } from '@orders/interfaces/order.interface';
import { ORDER_STATUS_BADGE_CLASS, ORDER_STATUS_LABELS } from '@shared/utils/order-status.utils';
import { ConfirmReadyModalComponent } from './confirm-ready-modal/confirm-ready-modal.component';
import { OrderPlacePipe } from '@orders/utils/order-place.pipe';

export interface ServedProductOrder {
  orderId: UUID;
  productOrderId: number;
  quantity: number;
}

const isDone = ({ quantity, servedQuantity }: ProductOrder) => servedQuantity >= quantity;

@Component({
  selector: 'app-order-card',
  host: { class: 'block' },
  imports: [OrderPlacePipe, DatePipe, TitleCasePipe, ConfirmReadyModalComponent],
  templateUrl: './order-card.component.html',
})
export class OrderCardComponent {
  readonly order = input.required<ContentOrder>();
  readonly changeStatus = output<OrderStatus>();
  readonly servedProductOrder = output<ServedProductOrder>();

  protected readonly orderStatus = OrderStatus;
  protected readonly statusColor = computed(
    () => ORDER_STATUS_BADGE_CLASS[this.order().orderStatus] ?? '',
  );
  protected readonly statusLabel = computed(
    () => ORDER_STATUS_LABELS[this.order().orderStatus] ?? '',
  );
  protected readonly showConfirmModal = signal(false);

  /** Lo que falta va primero; el resto por orden de pedido, para que las filas no salten al marcar. */
  protected readonly products = computed(() =>
    [...this.order().productOrders].sort(
      (a, b) => Number(isDone(a)) - Number(isDone(b)) || a.id - b.id,
    ),
  );

  /** Unidades servidas por producto: se marcan al instante y el pedido recargado las corrige. */
  private readonly served = linkedSignal(
    () =>
      new Map(
        this.order().productOrders.map(({ id, servedQuantity }) => [id, servedQuantity ?? 0]),
      ),
  );

  protected servedOf({ id }: ProductOrder): number {
    return this.served().get(id) ?? 0;
  }

  protected isServed(product: ProductOrder): boolean {
    return this.servedOf(product) === product.quantity;
  }

  protected serve(product: ProductOrder, quantity: 1 | -1) {
    const total = this.servedOf(product) + quantity;
    if (total < 0 || total > product.quantity) return;

    this.served.update((served) => new Map(served).set(product.id, total));
    this.servedProductOrder.emit({
      orderId: this.order().id,
      productOrderId: product.id,
      quantity,
    });
  }

  protected confirmReady() {
    this.showConfirmModal.set(false);
    this.changeStatus.emit(OrderStatus.READY);
  }
}
