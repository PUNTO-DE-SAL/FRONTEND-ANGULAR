import { Component, computed, inject, signal } from '@angular/core';
import { rxResource, takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { firstValueFrom, merge } from 'rxjs';

import { OrderUpdated } from '@orders/components/register-order/register-order.component';
import { ContentOrder, OrderStatus, RequestOrder, UUID } from '@orders/interfaces/order.interface';
import { OrderCartService } from '@orders/services/order-cart.service';
import { OrderService } from '@orders/services/order.service';
import { PaginationComponent } from '@shared/components/pagination/pagination.component';
import { PaginationService } from '@shared/components/pagination/pagination.service';
import { NotificationService } from '@shared/services/notification.service';
import { OrderSyncService } from '@shared/services/order-sync.service';
import { TableSyncService } from '@shared/services/table-sync.service';
import { errorMessage } from '@shared/utils/http-error.utils';
import { valueOr } from '@shared/utils/resource.utils';
import { TableHeaderStatusComponent } from '../../components/table-header-status/table-header-status.component';
import { TableListComponent } from '../../components/table-list/table-list.component';
import { RESTTable, TableStatus } from '../../interfaces/table.interface';
import { TableService } from '../../services/table.service';

@Component({
  selector: 'app-tables-page',
  imports: [TableListComponent, TableHeaderStatusComponent, PaginationComponent],
  templateUrl: './tables-page.component.html',
})
export class TablesPageComponent {
  private readonly tableService = inject(TableService);
  private readonly orderService = inject(OrderService);
  private readonly cart = inject(OrderCartService);
  private readonly orderSync = inject(OrderSyncService);
  private readonly notifications = inject(NotificationService);
  private readonly pagination = inject(PaginationService);

  protected readonly currentPage = this.pagination.currentPage;
  protected readonly status = signal<TableStatus | null>(null);

  protected readonly tablesResource = rxResource({
    params: () => ({ page: this.currentPage(), status: this.status() }),
    stream: ({ params: { page, status } }) => this.tableService.fetchTables(page, status),
  });

  private readonly result = computed(() => valueOr<RESTTable | null>(this.tablesResource, null));
  protected readonly tables = computed(() => this.result()?.content ?? []);
  protected readonly totalPages = computed(() => this.result()?.totalPages ?? 0);

  /** Al recargar las mismas mesas no cambia, así los pedidos no desaparecen mientras se recargan. */
  private readonly tableIds = computed(() => this.tables().map(({ id }) => id), {
    equal: (a, b) => a.length === b.length && a.every((id, index) => id === b[index]),
  });

  protected readonly activeOrdersResource = rxResource({
    params: () => (this.tableIds().length > 0 ? this.tableIds() : undefined),
    stream: ({ params }) => this.orderService.fetchActiveByTables(params),
  });

  protected readonly activeOrdersByTable = computed(
    () =>
      new Map(
        valueOr<ContentOrder[]>(this.activeOrdersResource, []).map((order) => [
          order.tableId,
          order,
        ]),
      ),
  );

  /** Sin los pedidos en curso una mesa ocupada parecería libre: se espera a tener ambos. */
  protected readonly isLoading = computed(
    () =>
      this.tablesResource.status() === 'loading' ||
      this.activeOrdersResource.status() === 'loading',
  );
  protected readonly loadError = computed(() => {
    const error = this.tablesResource.error() ?? this.activeOrdersResource.error();
    return error ? errorMessage(error, 'Error al cargar las mesas') : null;
  });

  constructor() {
    // Cambios hechos por otros usuarios
    merge(this.orderSync.orderUpdates$, inject(TableSyncService).tableUpdates$)
      .pipe(takeUntilDestroyed())
      .subscribe(({ remote }) => {
        if (remote) this.refresh();
      });
  }

  protected onStatusFilter(status: TableStatus | null) {
    this.status.set(status);
    this.pagination.resetPage();
  }

  protected refresh() {
    this.tablesResource.reload();
    this.activeOrdersResource.reload();
  }

  protected async onOrderCreated(order: RequestOrder) {
    const items = this.cart.takeCart(order.tableId);
    try {
      const { id, tableId } = await firstValueFrom(this.orderService.createOrder(order));
      this.orderSync.notifyOrderCreated(id, tableId);
      this.refresh();
    } catch (error) {
      // El pedido no se guardó: la mesa recupera sus productos y el comentario
      this.cart.restoreCart(order.tableId, items, order.comment);
      this.showError(error, 'Error al crear el pedido');
    }
  }

  protected async onOrderUpdated({ id, order }: OrderUpdated) {
    this.cart.takeCart(order.tableId);
    try {
      await firstValueFrom(this.orderService.updateOrder(id, order));
      this.refresh();
    } catch (error) {
      this.showError(error, 'Error al actualizar el pedido');
    }
  }

  protected async onStatusChange(orderId: UUID, newStatus: OrderStatus) {
    try {
      await firstValueFrom(this.orderService.updateOrderStatus(orderId, newStatus));
      this.orderSync.notifyStatusChange(orderId);
      this.refresh();
    } catch (error) {
      this.showError(error, 'Error al actualizar el estado de la orden');
    }
  }

  private showError(error: unknown, fallback: string) {
    this.notifications.showError('Error en el pedido', errorMessage(error, fallback));
  }
}
