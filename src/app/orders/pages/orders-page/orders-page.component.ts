import { Component, computed, inject, signal } from '@angular/core';
import { rxResource, takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { firstValueFrom } from 'rxjs';

import { KpiCardComponent } from '@shared/components/kpi-card/kpi-card.component';
import { PaginationService } from '@shared/components/pagination/pagination.service';
import { NotificationService } from '@shared/services/notification.service';
import { OrderSyncService } from '@shared/services/order-sync.service';
import { errorMessage } from '@shared/utils/http-error.utils';
import { debouncedSignal, valueOr } from '@shared/utils/resource.utils';
import { OrderStatusComponent } from '../../components/order-header-status/order-header-status.component';
import { OrderListComponent } from '../../components/order-list/order-list.component';
import { OrderStatus, RESTOrder, UUID } from '../../interfaces/order.interface';
import { OrderService } from '../../services/order.service';

@Component({
  selector: 'app-orders-page',
  imports: [OrderListComponent, OrderStatusComponent, KpiCardComponent],
  templateUrl: './orders-page.component.html',
})
export default class OrdersPageComponent {
  private readonly orderService = inject(OrderService);
  private readonly orderSync = inject(OrderSyncService);
  private readonly notifications = inject(NotificationService);
  private readonly pagination = inject(PaginationService);

  protected readonly currentPage = this.pagination.currentPage;
  protected readonly status = signal<OrderStatus | null>(null);
  protected readonly tableNumber = signal<number | null>(null);
  private readonly searchedTable = debouncedSignal(this.tableNumber, 500);

  /** La mesa buscada tiene prioridad sobre el filtro de estado. */
  protected readonly orderResource = rxResource({
    params: () => ({
      page: this.currentPage(),
      status: this.status(),
      table: this.searchedTable(),
    }),
    stream: ({ params: { page, status, table } }) =>
      table
        ? this.orderService.fetchByTable(table, { page, limit: 5 })
        : this.orderService.fetchOrders(status, { page, limit: 5 }),
  });

  private readonly result = computed(() => valueOr<RESTOrder | null>(this.orderResource, null));
  protected readonly orders = computed(() => this.result()?.content ?? []);
  protected readonly totalPages = computed(() => this.result()?.totalPages ?? 0);
  protected readonly totalOrders = computed(() => this.result()?.totalElements ?? 0);
  protected readonly pendingCount = computed(() => this.count(OrderStatus.PENDING));
  protected readonly preparingCount = computed(() => this.count(OrderStatus.PREPARING));
  protected readonly readyCount = computed(() => this.count(OrderStatus.READY));
  protected readonly loadError = computed(() => {
    const error = this.orderResource.error();
    return error ? errorMessage(error, 'Error al cargar las órdenes') : null;
  });

  constructor() {
    this.orderSync.orderUpdates$
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.orderResource.reload());
  }

  protected onStatusFilter(status: OrderStatus | null) {
    this.status.set(status);
    this.pagination.resetPage();
  }

  protected onTableSearch(table: number | null) {
    this.tableNumber.set(table);
    this.pagination.resetPage();
  }

  protected async onStatusChange(orderId: UUID, newStatus: OrderStatus) {
    try {
      await firstValueFrom(this.orderService.updateOrderStatus(orderId, newStatus));
      // El aviso también recarga esta lista
      this.orderSync.notifyStatusChange(orderId);
    } catch (error) {
      this.notifications.showError(
        'Error en el pedido',
        errorMessage(error, 'Error al actualizar el estado de la orden'),
      );
    }
  }

  private count(status: OrderStatus): number {
    return this.orders().filter(({ orderStatus }) => orderStatus === status).length;
  }
}
