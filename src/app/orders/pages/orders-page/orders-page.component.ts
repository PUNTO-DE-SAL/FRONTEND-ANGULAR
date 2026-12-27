import { Component, computed, inject, signal } from '@angular/core';
import { rxResource, takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { KpiCardComponent } from '@shared/components/kpi-card/kpi-card.component';
import { LoadErrorComponent } from '@shared/components/load-error/load-error.component';
import { PaginationService } from '@shared/components/pagination/pagination.service';
import { OrderSyncService } from '@shared/services/order-sync.service';
import { errorMessage } from '@shared/utils/http-error.utils';
import { debouncedSignal, lastValue } from '@shared/utils/resource.utils';
import { OrderStatusComponent } from '../../components/order-header-status/order-header-status.component';
import { OrderListComponent } from '../../components/order-list/order-list.component';
import { OrderStatus } from '../../interfaces/order.interface';
import { OrderService } from '../../services/order.service';
import { DateFilterComponent } from '@shared/components/date-filter/date-filter.component';
import { ANY_DATE, DateRange } from '@shared/utils/date-range.utils';

@Component({
  selector: 'app-orders-page',
  imports: [LoadErrorComponent, DateFilterComponent, OrderListComponent, OrderStatusComponent, KpiCardComponent],
  templateUrl: './orders-page.component.html',
})
export default class OrdersPageComponent {
  private readonly orderService = inject(OrderService);
  private readonly orderSync = inject(OrderSyncService);
  private readonly pagination = inject(PaginationService);

  protected readonly currentPage = this.pagination.currentPage;
  protected readonly status = signal<OrderStatus | null>(null);
  protected readonly tableNumber = signal<number | null>(null);
  private readonly searchedTable = debouncedSignal(this.tableNumber, 500);

  protected readonly dates = signal(ANY_DATE);

  protected readonly orderResource = rxResource({
    params: () => ({
      page: this.currentPage(),
      filters: { status: this.status(), tableNumber: this.searchedTable(), dates: this.dates() },
    }),
    stream: ({ params: { page, filters } }) =>
      this.orderService.fetchOrders(filters, { page, limit: 5 }),
  });

  private readonly result = lastValue(this.orderResource, () => [
    this.currentPage(),
    this.status(),
    this.searchedTable(),
    this.dates(),
  ]);
  protected readonly hasOrders = computed(() => this.result() !== undefined);
  protected readonly orders = computed(() => this.result()?.content ?? []);
  protected readonly totalPages = computed(() => this.result()?.totalPages ?? 0);
  protected readonly totalOrders = computed(() => this.result()?.totalElements ?? 0);
  protected readonly pendingCount = computed(() => this.count(OrderStatus.PENDING));
  protected readonly preparingCount = computed(() => this.count(OrderStatus.PREPARING));
  protected readonly readyCount = computed(() => this.count(OrderStatus.READY));
  protected readonly deliveredCount = computed(() => this.count(OrderStatus.DELIVERED));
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

  protected onDates(dates: DateRange) {
    this.dates.set(dates);
    this.pagination.resetPage();
  }

  private count(status: OrderStatus): number {
    return this.orders().filter(({ orderStatus }) => orderStatus === status).length;
  }
}
