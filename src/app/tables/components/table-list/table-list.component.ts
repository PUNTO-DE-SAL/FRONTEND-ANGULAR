import { Component, computed, inject, input, output, signal } from '@angular/core';

import { OrderViewComponent } from '@orders/components/order-view/order-view.component';
import {
  OrderUpdated,
  RegisterOrderComponent,
} from '@orders/components/register-order/register-order.component';
import { ContentOrder, RequestOrder } from '@orders/interfaces/order.interface';
import { OrderCartService } from '@orders/services/order-cart.service';
import { ContentTable, Table } from '../../interfaces/table.interface';
import { TableListItemComponent } from './table-list-item/table-list-item.component';
import { SkeletonComponent } from '@shared/components/skeleton/skeleton.component';

@Component({
  selector: 'app-table-list',
  imports: [SkeletonComponent, TableListItemComponent, RegisterOrderComponent, OrderViewComponent],
  templateUrl: './table-list.component.html',
})
export class TableListComponent {
  private readonly cart = inject(OrderCartService);

  readonly tables = input.required<ContentTable[]>();
  readonly activeOrdersByTable = input<ReadonlyMap<number, ContentOrder>>(new Map());
  readonly isLoading = input(false);
  readonly errorMessage = input<string | null>(null);
  readonly canEdit = input(false);

  readonly refresh = output<void>();
  readonly edit = output<ContentTable>();
  readonly orderCreated = output<RequestOrder>();
  readonly orderUpdated = output<OrderUpdated>();

  protected readonly selectedTable = signal<Table | null>(null);
  protected readonly isModifying = signal(false);
  /** Se decide al abrir: si otra persona cierra el pedido, su detalle no se convierte en uno nuevo. */
  protected readonly isNewOrder = signal(false);
  protected readonly selectedOrder = computed(() => {
    const table = this.selectedTable();
    return table ? (this.activeOrdersByTable().get(table.id) ?? null) : null;
  });

  protected openTable(table: Table) {
    if (this.cart.sendingTables().has(table.id)) return;
    this.cart.setCurrentTable(table.id);
    this.isModifying.set(false);
    this.isNewOrder.set(!this.activeOrdersByTable().has(table.id));
    if (this.isNewOrder()) this.cart.discardEdited(table.id);
    this.selectedTable.set(table);
  }

  protected closeTable() {
    const table = this.selectedTable();
    // Los productos de un pedido guardado no deben quedar para el próximo cliente de la mesa
    // (si se está enviando, se vacía al recibir la respuesta)
    if (table && this.isModifying() && !this.cart.sendingTables().has(table.id)) {
      this.cart.takeCart(table.id);
    }
    this.selectedTable.set(null);
  }
}
