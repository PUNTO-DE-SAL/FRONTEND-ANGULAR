import { Component, computed, inject, signal } from '@angular/core';
import { rxResource, takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { debounceTime, firstValueFrom, map, merge, Observable } from 'rxjs';

import { SeparacionService } from '@separaciones/services/separacion.service';
import { PensionistaService } from '@pensionistas/services/pensionista.service';
import { MenuDiarioService } from '@menu/services/menu-diario.service';
import { ProductService } from '@products/services/product.service';
import { OrderSyncService } from '@shared/services/order-sync.service';
import { WebSocketService } from '@shared/services/websocket.service';
import { errorMessage } from '@shared/utils/http-error.utils';
import { valueOr } from '@shared/utils/resource.utils';
import { MenuDiarioItem } from '@menu/interfaces/menu.interface';
import { Pensionista } from '@pensionistas/interfaces/pensionista.interface';
import { Product } from '@products/interfaces/product.type';
import { LoadErrorComponent } from '@shared/components/load-error/load-error.component';
import { PageHeaderComponent } from '@shared/components/page-header/page-header.component';
import { KpiCardComponent } from '@shared/components/kpi-card/kpi-card.component';
import { SeparacionCardComponent } from '@separaciones/components/separacion-card/separacion-card.component';
import { NuevaSeparacionModalComponent } from '@separaciones/components/nueva-separacion-modal/nueva-separacion-modal.component';
import { Separacion, SeparacionStatus } from '@separaciones/interfaces/separacion.interface';
import { SkeletonComponent } from '@shared/components/skeleton/skeleton.component';

@Component({
  selector: 'app-separaciones-page',
  imports: [SkeletonComponent, LoadErrorComponent, PageHeaderComponent, KpiCardComponent, SeparacionCardComponent, NuevaSeparacionModalComponent],
  templateUrl: './separaciones-page.component.html',
})
export default class SeparacionesPageComponent {
  private separacionService  = inject(SeparacionService);
  private pensionistaService = inject(PensionistaService);
  private menuService        = inject(MenuDiarioService);
  private productService     = inject(ProductService);
  private wsService          = inject(WebSocketService);
  private orderSync          = inject(OrderSyncService);

  separacionesResource = rxResource({ stream: () => this.separacionService.findToday() });
  pensionistasResource = rxResource({ stream: () => this.pensionistaService.findAllActive() });
  menuResource         = rxResource({ stream: () => this.menuService.findToday() });
  availableProductsResource = rxResource({
    params: () => this.productService.version(),
    stream: () => this.productService.fetchAllProducts().pipe(
      map(ps => ps.filter(p => p.available && p.active))
    ),
  });

  separaciones      = computed(() => valueOr<Separacion[]>(this.separacionesResource, []));
  pensionistas      = computed(() => valueOr<Pensionista[]>(this.pensionistasResource, []));
  menuItems         = computed(() => valueOr<MenuDiarioItem[]>(this.menuResource, []));
  availableProducts = computed(() => valueOr<Product[]>(this.availableProductsResource, []));

  pendientes = computed(() => this.separaciones().filter(s => s.status === 'PENDIENTE').length);
  listas     = computed(() => this.separaciones().filter(s => s.status === 'LISTA').length);
  entregadas = computed(() => this.separaciones().filter(s => s.status === 'ENTREGADA').length);

  menuItemsMap = computed(() => new Map(this.menuItems().map(m => [m.productId, m])));

  productosParaModal = computed(() => {
    const menuMap = this.menuItemsMap();
    return this.availableProducts().map(p => {
      const menu = menuMap.get(p.id);
      // Platos: porciones del día. Bebidas y descartables: su stock.
      const limits = [menu?.remainingPortions, p.stock].filter((limit) => limit != null);
      const remaining = limits.length ? Math.max(0, Math.floor(Math.min(...limits))) : null;
      return {
        productId:         p.id,
        productName:       p.name,
        productPrice:      p.price,
        productType:       p.productTypeName,
        imageUrl:          p.imageUrl ?? null,
        remainingPortions: remaining,
        soldOut:           (menu?.soldOut ?? false) || remaining === 0,
      };
    });
  });

  showModal   = signal(false);
  actionError = signal<string | null>(null);
  /** Separaciones con una petición en curso: un doble toque no la repite. */
  protected readonly busy = signal<ReadonlySet<number>>(new Set());

  constructor() {
    // Separaciones de otros equipos, sus cobros y los pedidos que consumen porciones
    merge(this.wsService.separacionEvents$, this.orderSync.orderUpdates$)
      .pipe(debounceTime(300), takeUntilDestroyed())
      .subscribe(() => this.reload());
  }

  onModalConfirmed() {
    this.showModal.set(false);
    this.reload();
  }

  protected changeStatus({ id }: Separacion, status: SeparacionStatus) {
    return this.run(id, this.separacionService.changeStatus(id, status), 'Error al cambiar estado');
  }

  protected cancel({ id }: Separacion) {
    return this.run(id, this.separacionService.cancel(id), 'Error al cancelar');
  }

  private async run(id: number, request: Observable<unknown>, fallback: string) {
    if (this.busy().has(id)) return;
    this.actionError.set(null);
    this.busy.update((ids) => new Set(ids).add(id));
    try {
      await firstValueFrom(request);
    } catch (error) {
      this.actionError.set(errorMessage(error, fallback));
    } finally {
      this.busy.update((ids) => new Set([...ids].filter((current) => current !== id)));
      // También tras un error: otra persona pudo cambiarla
      this.reload();
    }
  }

  private reload() {
    this.separacionesResource.reload();
    this.menuResource.reload();
    this.pensionistasResource.reload();
  }
}
