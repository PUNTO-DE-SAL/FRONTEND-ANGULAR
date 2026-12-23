import { Component, computed, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { rxResource, takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { OrderService } from '../../services/order.service';
import { OrderListComponent } from '../../components/order-list/order-list.component';
import { OrderStatusComponent } from '../../components/order-header-status/order-header-status.component';
import { OrderStatus, UUID } from '../../interfaces/order.interface';
import { KpiCardComponent } from '@src/app/shared/components/kpi-card/kpi-card.component';

import { PaginationService } from '@shared/components/pagination/pagination.service';
import { OrderSyncService } from '@src/app/shared/services/order-sync.service';

enum Direction {
  ASC = 'ASC',
  DESC = 'DESC',
}

@Component({
  selector: 'app-orders-page',
  imports: [OrderListComponent, OrderStatusComponent, KpiCardComponent],
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './orders-page.component.html',
})
export default class OrdersPageComponent {
  orderService = inject(OrderService);
  paginationService = inject(PaginationService);
  private orderSyncService = inject(OrderSyncService);

  selectedOrderStatus = signal<OrderStatus | null>(null);
  tableNumber         = signal<number | null>(null);

  isLoading  = computed(() => this.orderResource.isLoading() && !this.orderResource.error());
  loadError  = computed(() => (this.orderResource.error() as Error | undefined)?.message ?? null);
  totalOrders  = computed(() => this.orderResource.value()?.totalElements ?? 0);
  pendingCount = computed(() =>
    (this.orderResource.value()?.content ?? [])
      .filter(o => o.orderStatus === OrderStatus.PENDING).length
  );
  preparingCount = computed(() =>
    (this.orderResource.value()?.content ?? [])
      .filter(o => o.orderStatus === OrderStatus.PREPARING).length
  );
  readyCount = computed(() =>
    (this.orderResource.value()?.content ?? [])
      .filter(o => o.orderStatus === OrderStatus.READY).length
  );

  constructor() {
    this.orderSyncService.orderUpdates$.pipe(takeUntilDestroyed()).subscribe(() => {
      this.refreshResources();
    });
  }

  onStatusChange(orderId: UUID, newStatus: OrderStatus) {
    this.orderService.updateOrderStatus(orderId, newStatus).subscribe({
      next: (response) => {
        this.orderSyncService.notifyStatusChange(orderId);

        this.refreshResources();
      },
      error: (error) => {
        console.error('Error change order:', error);
      },
    });
  }

  refreshResources() {
    this.orderService.clearCache();
    this.orderResource.reload();
  }

  orderResource = rxResource({
    params: () => ({
      status: this.selectedOrderStatus(),
      page: this.paginationService.currentPage(),
      direction: Direction.DESC,
      sortField: 'createdAt',
      tableNumber: this.tableNumber(),
    }),

    stream: ({ params }) => {
      if (params.tableNumber !== null && params.tableNumber !== 0)
        return this.orderService.searchByTableNumber(
          { page: params.page, limit: 5 },
          params.tableNumber
        );

      if (params.status !== null)
        return this.orderService.fecthOrders({
          page: params.page,
          status: params.status,
        });

      return this.orderService.fetchAtmOrders({
        page: params.page,
        direction: params.direction,
        sortField: params.sortField,
      });
    },
  });
}
