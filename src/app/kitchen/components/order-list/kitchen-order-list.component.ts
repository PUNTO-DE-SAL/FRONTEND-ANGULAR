import { Component, computed, input, output } from '@angular/core';

import { ContentOrder, OrderStatus, UUID } from '@orders/interfaces/order.interface';
import { ListStateComponent } from '@shared/components/list-state/list-state.component';
import { OrderCardComponent, ServedProductOrder } from '../order-card/order-card.component';

export interface StatusChange {
  orderId: UUID;
  newStatus: OrderStatus;
}

const newestFirst = (a: ContentOrder, b: ContentOrder) =>
  new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();

@Component({
  selector: 'app-kitchen-order-list',
  imports: [OrderCardComponent, ListStateComponent],
  templateUrl: './kitchen-order-list.component.html',
})
export class KitchenOrderListComponent {
  readonly orders = input.required<ContentOrder[]>();
  readonly isLoading = input(false);
  readonly errorMessage = input<string | null>(null);
  readonly retry = output<void>();

  readonly statusChange = output<StatusChange>();
  readonly servedProductOrder = output<ServedProductOrder>();

  /** Primero lo que falta preparar; al final lo que espera entrega. */
  protected readonly activeOrders = computed(() => {
    const sorted = [...this.orders()].sort(newestFirst);
    return [
      ...sorted.filter(
        ({ orderStatus }) =>
          orderStatus === OrderStatus.PENDING || orderStatus === OrderStatus.PREPARING,
      ),
      ...sorted.filter(({ orderStatus }) => orderStatus === OrderStatus.READY),
    ];
  });
}
