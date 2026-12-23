import { Component, computed, inject, input, output, signal } from '@angular/core';

import { OrderViewComponent } from '@orders/components/order-view/order-view.component';
import {
  OrderUpdated,
  RegisterOrderComponent,
} from '@orders/components/register-order/register-order.component';
import { ContentOrder, OrderStatus, RequestOrder, UUID } from '@orders/interfaces/order.interface';
import { OrderCartService } from '@orders/services/order-cart.service';
import { ContentTable, Table } from '../../interfaces/table.interface';
import { TableListItemComponent } from './table-list-item/table-list-item.component';

interface StatusChange {
  orderId: UUID;
  newStatus: OrderStatus;
}

@Component({
  selector: 'app-table-list',
  imports: [TableListItemComponent, RegisterOrderComponent, OrderViewComponent],
  templateUrl: './table-list.component.html',
})
export class TableListComponent {
  private readonly cart = inject(OrderCartService);

  readonly tables = input.required<ContentTable[]>();
  readonly activeOrdersByTable = input<ReadonlyMap<number, ContentOrder>>(new Map());
  readonly isLoading = input(false);
  readonly errorMessage = input<string | null>(null);

  readonly statusChange = output<StatusChange>();
  readonly refresh = output<void>();
  readonly orderCreated = output<RequestOrder>();
  readonly orderUpdated = output<OrderUpdated>();

  protected readonly orderStatus = OrderStatus;

  protected readonly selectedTable = signal<Table | null>(null);
  protected readonly isModifying = signal(false);
  protected readonly selectedOrder = computed(() => {
    const table = this.selectedTable();
    return table ? (this.activeOrdersByTable().get(table.id) ?? null) : null;
  });

  protected openTable(table: Table) {
    this.cart.setCurrentTable(table.id);
    this.isModifying.set(false);
    this.selectedTable.set(table);
  }
}
