import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { rxResource, takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { firstValueFrom, merge } from 'rxjs';

import { AuthService } from '@auth/services/auth.service';
import { OrderUpdated } from '@orders/components/register-order/register-order.component';
import { ContentOrder, RequestOrder } from '@orders/interfaces/order.interface';
import { CartKey, cartKey, OrderCartService, TAKEAWAY_CART } from '@orders/services/order-cart.service';
import { OrderService } from '@orders/services/order.service';
import { orderPlace } from '@orders/utils/order-place.pipe';
import { LoadErrorComponent } from '@shared/components/load-error/load-error.component';
import { PaginationComponent } from '@shared/components/pagination/pagination.component';
import { PaginationService } from '@shared/components/pagination/pagination.service';
import { NotificationService } from '@shared/services/notification.service';
import { OrderSyncService } from '@shared/services/order-sync.service';
import { TableSyncService } from '@shared/services/table-sync.service';
import { errorMessage, UnconfirmedWriteError } from '@shared/utils/http-error.utils';
import { lastValue } from '@shared/utils/resource.utils';
import { TableFormModalComponent } from '../../components/table-form-modal/table-form-modal.component';
import { TableHeaderStatusComponent } from '../../components/table-header-status/table-header-status.component';
import { TableListComponent } from '../../components/table-list/table-list.component';
import { TakeawayOrdersComponent } from '../../components/takeaway-orders/takeaway-orders.component';
import { ContentTable, TableStatus } from '../../interfaces/table.interface';
import { TableService } from '../../services/table.service';

@Component({
  selector: 'app-tables-page',
  imports: [
    LoadErrorComponent,
    TableListComponent,
    TakeawayOrdersComponent,
    TableHeaderStatusComponent,
    TableFormModalComponent,
    PaginationComponent,
  ],
  templateUrl: './tables-page.component.html',
})
export class TablesPageComponent {
  private readonly tableService = inject(TableService);
  private readonly orderService = inject(OrderService);
  private readonly cart = inject(OrderCartService);
  private readonly orderSync = inject(OrderSyncService);
  private readonly notifications = inject(NotificationService);
  private readonly pagination = inject(PaginationService);
  private readonly auth = inject(AuthService);

  protected readonly currentPage = this.pagination.currentPage;
  protected readonly status = signal<TableStatus | null>(null);
  protected readonly canManage = computed(() => this.auth.hasRole('GERENTE'));
  /** Mesa que se edita, 'new' al crear una o `null` con el formulario cerrado. */
  protected readonly editing = signal<ContentTable | 'new' | null>(null);

  protected readonly tablesResource = rxResource({
    params: () => ({ page: this.currentPage(), status: this.status() }),
    stream: ({ params: { page, status } }) => this.tableService.fetchTables(page, status),
  });

  private readonly result = lastValue(this.tablesResource, () => [
    this.currentPage(),
    this.status(),
  ]);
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

  private readonly activeOrders = lastValue(this.activeOrdersResource, () => this.tableIds());

  protected readonly activeOrdersByTable = computed(
    () =>
      new Map(
        // Llegan del más nuevo al más antiguo: si una mesa tuviera varios, queda el más nuevo
        [...(this.activeOrders() ?? [])]
          .reverse()
          .flatMap((order) => (order.tableId === null ? [] : [[order.tableId, order] as const])),
      ),
  );

  protected readonly takeawayResource = rxResource({
    stream: () => this.orderService.fetchOpenTakeaway(),
  });
  protected readonly takeawayOrders = lastValue(this.takeawayResource, () => 'para-llevar');

  /** Sin los pedidos en curso una mesa ocupada parecería libre: se espera a tener ambos. */
  protected readonly isReady = computed(
    () =>
      this.result() !== undefined &&
      (this.tableIds().length === 0 || this.activeOrders() !== undefined),
  );
  protected readonly isLoading = computed(
    () =>
      !this.isReady() &&
      (this.tablesResource.isLoading() || this.activeOrdersResource.isLoading()),
  );
  protected readonly failedResource = computed(() =>
    this.tablesResource.error() ? this.tablesResource : this.activeOrdersResource,
  );
  protected readonly loadError = computed(() => {
    const error = this.tablesResource.error() ?? this.activeOrdersResource.error();
    return error ? errorMessage(error, 'Error al cargar las mesas') : null;
  });

  constructor() {
    // Cambios propios y de otros usuarios
    merge(this.orderSync.orderUpdates$, inject(TableSyncService).tableUpdates$)
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.refresh());

    // Un pedido enviado sin respuesta que ya figura en su mesa sí se guardó
    effect(() => {
      const orders = this.activeOrdersByTable();
      untracked(() => orders.forEach((order, tableId) => this.confirmSent(tableId, order)));
    });
    effect(() => {
      const orders = this.takeawayOrders() ?? [];
      untracked(() => {
        const name = this.cart.takeawayName().toLowerCase();
        const sent = orders.find(({ customerName }) => customerName?.toLowerCase() === name);
        if (sent) this.confirmSent(TAKEAWAY_CART, sent);
      });
    });
  }

  private confirmSent(tableId: CartKey, order: ContentOrder) {
    if (!this.cart.confirmSent(tableId, order)) return;
    this.notifications.showSuccess('El pedido sí se guardó', orderPlace(order));
  }

  protected onStatusFilter(status: TableStatus | null) {
    this.status.set(status);
    this.pagination.resetPage();
  }

  protected refresh() {
    this.tablesResource.reload();
    this.activeOrdersResource.reload();
    this.takeawayResource.reload();
  }

  protected onTableSaved() {
    this.editing.set(null);
    this.refresh();
  }

  protected onTableDeleted({ id }: ContentTable) {
    this.editing.set(null);
    // Lo que quedó sin enviar en su carrito ya no tiene mesa
    this.cart.takeCart(id);
    // Era la única de la página: quedarse mostraría una lista vacía
    if (this.tables().length === 1) this.pagination.resetPage();
    this.refresh();
  }

  protected async onOrderCreated(order: RequestOrder) {
    const key = cartKey(order);
    this.cart.startSending({ ...order, tableId: key }, true);
    try {
      const { id, tableId } = await firstValueFrom(this.orderService.createOrder(order));
      this.cart.finishSending(key, true);
      this.cart.takeCart(key);
      this.orderSync.notifyOrderCreated(id, tableId);
    } catch (error) {
      // La mesa conserva sus productos y el comentario
      this.cart.finishSending(key, !(error instanceof UnconfirmedWriteError));
      this.showError(error, 'Error al crear el pedido');
      // Pudo guardarse, o abrirlo otra persona
      this.refresh();
    }
  }

  protected async onOrderUpdated({ id, order }: OrderUpdated) {
    const key = cartKey(order, id);
    this.cart.startSending({ ...order, tableId: key }, false);
    try {
      await firstValueFrom(this.orderService.updateOrder(id, order));
      this.cart.takeCart(key);
    } catch (error) {
      // Con 409 otra persona cambió o cerró el pedido: lo editado ya no vale, solo lo agregado
      if (error instanceof HttpErrorResponse && error.status === 409) {
        this.cart.restoreAdded(key, this.cart.takeCart(key));
      }
      this.showError(error, 'Error al actualizar el pedido');
    } finally {
      this.cart.finishSending(key, true);
      this.refresh();
    }
  }

  private showError(error: unknown, fallback: string) {
    this.notifications.showError('Error en el pedido', errorMessage(error, fallback));
  }
}
