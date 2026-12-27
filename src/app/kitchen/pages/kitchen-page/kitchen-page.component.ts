import { Component, computed, inject, signal } from '@angular/core';
import { rxResource, takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { firstValueFrom, Observable } from 'rxjs';

import { KitchenNavComponent } from '@kitchen/components/kitchen-nav/kitchen-nav.component';
import { KitchenOrderListComponent } from '@kitchen/components/order-list/kitchen-order-list.component';
import { KitchenService } from '@kitchen/services/kitchen.service';
import { OrderStatus, UUID } from '@orders/interfaces/order.interface';
import { OrderService } from '@orders/services/order.service';
import { LoadErrorComponent } from '@shared/components/load-error/load-error.component';
import { PaginationService } from '@shared/components/pagination/pagination.service';
import { NotificationService } from '@shared/services/notification.service';
import { OrderSyncService } from '@shared/services/order-sync.service';
import { errorMessage } from '@shared/utils/http-error.utils';
import { debouncedSignal, lastValue } from '@shared/utils/resource.utils';
import { ServedProductOrder } from '../../components/order-card/order-card.component';

@Component({
  selector: 'app-kitchen-page',
  imports: [LoadErrorComponent, KitchenOrderListComponent, KitchenNavComponent],
  templateUrl: './kitchen-page.component.html',
})
export default class KitchenPageComponent {
  private readonly kitchenService = inject(KitchenService);
  private readonly orderService = inject(OrderService);
  private readonly orderSync = inject(OrderSyncService);
  private readonly notifications = inject(NotificationService);
  private readonly pagination = inject(PaginationService);

  protected readonly currentPage = this.pagination.currentPage;
  protected readonly tableNumber = signal<number | null>(null);
  private readonly searchedTable = debouncedSignal(this.tableNumber, 500);

  protected readonly ordersResource = rxResource({
    params: () => ({ page: this.currentPage(), table: this.searchedTable() }),
    stream: ({ params: { page, table } }) =>
      table
        ? this.orderService.fetchByTableNumber(table, { page, limit: 8 })
        : this.kitchenService.fetchActiveOrders(page),
  });

  private readonly result = lastValue(this.ordersResource, () => [
    this.currentPage(),
    this.searchedTable(),
  ]);
  /** Con los pedidos ya en pantalla, un fallo no los quita: cocina sigue trabajando con ellos. */
  protected readonly hasOrders = computed(() => this.result() !== undefined);
  protected readonly orders = computed(() => this.result()?.content ?? []);
  protected readonly totalPages = computed(() => this.result()?.totalPages ?? 0);
  protected readonly loadError = computed(() => {
    const error = this.ordersResource.error();
    return error ? errorMessage(error, 'Error al cargar las órdenes de cocina') : null;
  });

  constructor() {
    this.orderSync.orderUpdates$.pipe(takeUntilDestroyed()).subscribe(({ type, remote }) => {
      // Las acciones de esta pantalla ya recargan la lista por su cuenta
      if (type === 'created' || remote) this.ordersResource.reload();
    });
  }

  protected async onStatusChange(orderId: UUID, status: OrderStatus) {
    const done = await this.run(
      this.orderService.updateOrderStatus(orderId, status),
      'Error al actualizar el estado de la orden',
    );
    if (done) this.orderSync.notifyStatusChange(orderId);
  }

  protected async onServeProduct(served: ServedProductOrder) {
    const done = await this.run(
      this.kitchenService.serveProductOrder(served),
      'Error al actualizar el producto servido',
    );
    if (done) this.orderSync.notifyProductChange(served.orderId);
  }

  protected onTableSearch(table: number | null) {
    this.tableNumber.set(table);
    this.pagination.resetPage();
  }

  protected onRefresh() {
    this.ordersResource.reload();
  }

  /** Tras un error también recarga: las tarjetas vuelven a lo que tiene el servidor. */
  private async run(request: Observable<unknown>, fallback: string): Promise<boolean> {
    try {
      await firstValueFrom(request);
      return true;
    } catch (error) {
      this.notifications.showError('Cocina', errorMessage(error, fallback));
      return false;
    } finally {
      this.ordersResource.reload();
    }
  }
}
