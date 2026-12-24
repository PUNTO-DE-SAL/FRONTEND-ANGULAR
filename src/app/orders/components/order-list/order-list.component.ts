import { Component, input, output, linkedSignal } from '@angular/core';
import {
  ContentOrder,
} from '../../interfaces/order.interface';
import { OrderListItemComponent } from './order-list-item/order-list-item.component';
import { OrderViewComponent } from '../order-view/order-view.component';
import { PaginationComponent } from '@src/app/shared/components/pagination/pagination.component';
import { ListStateComponent } from '@src/app/shared/components/list-state/list-state.component';

@Component({
  selector: 'app-order-list',
  imports: [OrderListItemComponent, OrderViewComponent, PaginationComponent, ListStateComponent],
  templateUrl: './order-list.component.html',
})
export class OrderListComponent {
  orders       = input.required<ContentOrder[]>({});
  totalPages   = input.required<number>();
  currentPage  = input.required<number>();
  isEmpty      = input<boolean>(false);
  isLoading    = input<boolean>(false);
  errorMessage = input<string | null>(null);
  retry = output<void>();

  /** Al recargar la lista, el detalle abierto toma los datos nuevos del pedido */
  selectedOrder = linkedSignal<ContentOrder[], ContentOrder | null>({
    source: () => this.orders(),
    computation: (orders, previous) => {
      const selected = previous?.value;
      if (!selected) return null;
      return orders.find((order) => order.id === selected.id) ?? selected;
    },
  });

  openViewOrder(order: ContentOrder)  { this.selectedOrder.set(order); }
  closeViewOrder()                    { this.selectedOrder.set(null);  }
}
