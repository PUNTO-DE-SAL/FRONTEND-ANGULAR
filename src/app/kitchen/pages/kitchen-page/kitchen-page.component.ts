import { Component, computed, inject, signal } from '@angular/core';
import { rxResource, takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { debounceTime, filter, firstValueFrom, merge, Observable } from 'rxjs';

import { KitchenNavComponent, KitchenView } from '@kitchen/components/kitchen-nav/kitchen-nav.component';
import { KitchenOrderListComponent } from '@kitchen/components/order-list/kitchen-order-list.component';
import { KitchenSeparacionListComponent } from '@kitchen/components/separacion-list/kitchen-separacion-list.component';
import { KitchenService } from '@kitchen/services/kitchen.service';
import { OrderStatus, UUID } from '@orders/interfaces/order.interface';
import { OrderService } from '@orders/services/order.service';
import { SeparacionService } from '@separaciones/services/separacion.service';
import { LoadErrorComponent } from '@shared/components/load-error/load-error.component';
import { NotificationService } from '@shared/services/notification.service';
import { OrderSyncService } from '@shared/services/order-sync.service';
import { WebSocketService } from '@shared/services/websocket.service';
import { errorMessage } from '@shared/utils/http-error.utils';
import { lastValue } from '@shared/utils/resource.utils';
import { ServedProductOrder } from '../../components/order-card/order-card.component';

@Component({
  selector: 'app-kitchen-page',
  imports: [LoadErrorComponent, KitchenOrderListComponent, KitchenSeparacionListComponent, KitchenNavComponent],
  templateUrl: './kitchen-page.component.html',
})
export default class KitchenPageComponent {
  private readonly kitchenService = inject(KitchenService);
  private readonly orderService = inject(OrderService);
  private readonly orderSync = inject(OrderSyncService);
  private readonly notifications = inject(NotificationService);
  private readonly separacionService = inject(SeparacionService);
  private readonly ws = inject(WebSocketService);

  protected readonly view = signal<KitchenView>('orders');
  protected readonly tableNumber = signal<number | null>(null);

  protected readonly ordersResource = rxResource({ stream: () => this.kitchenService.fetchActiveOrders() });
  private readonly loadedOrders = lastValue(this.ordersResource, () => null);
  /** Con los pedidos ya en pantalla, un fallo no los quita: cocina sigue trabajando con ellos. */
  protected readonly hasOrders = computed(() => this.loadedOrders() !== undefined);
  protected readonly orders = computed(() => this.loadedOrders() ?? []);
  protected readonly visibleOrders = computed(() => {
    const table = this.tableNumber();
    return table === null
      ? this.orders()
      : this.orders().filter(({ tableNumber }) => Number(tableNumber) === table && tableNumber !== null);
  });

  protected readonly separacionesResource = rxResource({ stream: () => this.separacionService.findToday() });
  private readonly loadedSeparaciones = lastValue(this.separacionesResource, () => null);
  protected readonly hasSeparaciones = computed(() => this.loadedSeparaciones() !== undefined);
  /** Primero lo que falta preparar; cada grupo llega del servidor de la más antigua a la más nueva. */
  protected readonly separaciones = computed(() => {
    const all = this.loadedSeparaciones() ?? [];
    return [
      ...all.filter(({ status }) => status === 'PENDIENTE'),
      ...all.filter(({ status }) => status === 'LISTA'),
    ];
  });
  protected readonly pendingSeparaciones = computed(
    () => this.separaciones().filter(({ status }) => status === 'PENDIENTE').length,
  );
  /** Separaciones con una petición en curso: un doble toque no la repite. */
  protected readonly busy = signal<ReadonlySet<number>>(new Set());

  protected readonly loadError = computed(() => {
    const error = this.ordersResource.error();
    return error ? errorMessage(error, 'Error al cargar las órdenes de cocina') : null;
  });
  protected readonly separacionesError = computed(() => {
    const error = this.separacionesResource.error();
    return error ? errorMessage(error, 'No se pudieron cargar las separaciones') : null;
  });

  constructor() {
    this.orderSync.orderUpdates$.pipe(takeUntilDestroyed()).subscribe(({ type, remote }) => {
      // Las acciones de esta pantalla ya recargan la lista por su cuenta
      if (type === 'created' || remote) this.ordersResource.reload();
    });
    merge(
      this.ws.separacionEvents$,
      this.orderSync.orderUpdates$.pipe(filter(({ type }) => type === 'reconnected')),
    )
      .pipe(debounceTime(300), takeUntilDestroyed())
      .subscribe(() => this.separacionesResource.reload());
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

  protected async onSeparacionReady(id: number) {
    if (this.busy().has(id)) return;
    this.busy.update((ids) => new Set(ids).add(id));
    try {
      await firstValueFrom(this.separacionService.changeStatus(id, 'LISTA'));
    } catch (error) {
      this.notifications.showError('Cocina', errorMessage(error, 'Error al marcar la separación'));
    } finally {
      this.busy.update((ids) => new Set([...ids].filter((current) => current !== id)));
      this.separacionesResource.reload();
    }
  }

  protected onRefresh() {
    this.ordersResource.reload();
    this.separacionesResource.reload();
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
