import { Component, input, output, linkedSignal, ChangeDetectionStrategy } from '@angular/core';
import {
  ContentOrder,
  OrderStatus,
  UUID,
} from '../../interfaces/order.interface';
import { OrderListItemComponent } from './order-list-item/order-list-item.component';
import { OrderViewComponent } from '../order-view/order-view.component';
import { PaginationComponent } from '@src/app/shared/components/pagination/pagination.component';
import { ListStateComponent } from '@src/app/shared/components/list-state/list-state.component';

interface StatusChange {
  orderId: UUID;
  newStatus: OrderStatus;
}

@Component({
  selector: 'app-order-list',
  imports: [OrderListItemComponent, OrderViewComponent, PaginationComponent, ListStateComponent],
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './order-list.component.html',
})
export class OrderListComponent {
  orders       = input.required<ContentOrder[]>({});
  totalPages   = input.required<number>();
  currentPage  = input.required<number>();
  isEmpty      = input<boolean>(false);
  isLoading    = input<boolean>(false);
  errorMessage = input<string | null>(null);

  /** Al recargar la lista, el detalle abierto toma los datos nuevos del pedido */
  selectedOrder = linkedSignal<ContentOrder[], ContentOrder | null>({
    source: () => this.orders(),
    computation: (orders, previous) => {
      const selected = previous?.value;
      if (!selected) return null;
      return orders.find((order) => order.id === selected.id) ?? selected;
    },
  });
  statusChange  = output<StatusChange>();
  orderStatus   = OrderStatus;

  onChangeStatus(orderId: UUID, newStatus: OrderStatus) {
    this.statusChange.emit({ orderId, newStatus });
  }

  openViewOrder(order: ContentOrder)  { this.selectedOrder.set(order); }
  closeViewOrder()                    { this.selectedOrder.set(null);  }
}
