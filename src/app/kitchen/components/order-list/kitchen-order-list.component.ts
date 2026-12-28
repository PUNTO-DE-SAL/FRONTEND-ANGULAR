import { Component, computed, input, output } from '@angular/core';

import { ContentOrder, OrderStatus, UUID } from '@orders/interfaces/order.interface';
import { ListStateComponent } from '@shared/components/list-state/list-state.component';
import { OrderCardComponent, ServedProductOrder } from '../order-card/order-card.component';

export interface StatusChange {
  orderId: UUID;
  newStatus: OrderStatus;
}

/** Desde cuándo espera: si volvió a cocina por platos agregados, desde ese momento. */
const waitingSince = ({ createdAt, returnedToKitchenAt }: ContentOrder) =>
  new Date(returnedToKitchenAt ?? createdAt).getTime();
const oldestFirst = (a: ContentOrder, b: ContentOrder) => waitingSince(a) - waitingSince(b);

@Component({
  selector: 'app-kitchen-order-list',
  imports: [OrderCardComponent, ListStateComponent],
  templateUrl: './kitchen-order-list.component.html',
})
export class KitchenOrderListComponent {
  readonly orders = input.required<ContentOrder[]>();
  readonly isLoading = input(false);
  readonly errorMessage = input<string | null>(null);
  readonly emptyMessage = input('Todas las órdenes han sido completadas');
  readonly retry = output<void>();

  readonly statusChange = output<StatusChange>();
  readonly servedProductOrder = output<ServedProductOrder>();

  /** Primero lo que falta preparar, empezando por el más antiguo; al final lo que espera entrega. */
  protected readonly activeOrders = computed(() => {
    const sorted = [...this.orders()].sort(oldestFirst);
    return [
      ...sorted.filter(
        ({ orderStatus }) =>
          orderStatus === OrderStatus.PENDING || orderStatus === OrderStatus.PREPARING,
      ),
      ...sorted.filter(({ orderStatus }) => orderStatus === OrderStatus.READY),
    ];
  });
}
