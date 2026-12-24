import { Component, computed, inject, signal } from '@angular/core';
import { rxResource, takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { firstValueFrom, map } from 'rxjs';

import { SeparacionService } from '@separaciones/services/separacion.service';
import { PensionistaService } from '@pensionistas/services/pensionista.service';
import { MenuDiarioService } from '@menu/services/menu-diario.service';
import { ProductService } from '@products/services/product.service';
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

  separacionesResource = rxResource({ stream: () => this.separacionService.findToday() });
  pensionistasResource = rxResource({ stream: () => this.pensionistaService.findAllActive() });
  menuResource         = rxResource({ stream: () => this.menuService.findToday() });
  availableProductsResource = rxResource({
    stream: () => this.productService.fetchAllProducts(500).pipe(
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
      return {
        productId:         p.id,
        productName:       p.name,
        productPrice:      p.price,
        productType:       p.productTypeName,
        imageUrl:          p.imageUrl ?? null,
        remainingPortions: menu?.remainingPortions ?? null,
        soldOut:           menu?.soldOut ?? false,
      };
    });
  });

  showModal   = signal(false);
  actionError = signal<string | null>(null);

  constructor() {
    this.wsService.productEvents$.pipe(takeUntilDestroyed()).subscribe(event => {
      if (event.type === 'PRODUCT_AVAILABILITY') this.availableProductsResource.reload();
    });
  }

  onModalConfirmed() {
    this.showModal.set(false);
    this.separacionesResource.reload();
    this.menuResource.reload();
  }

  async changeStatus(separacion: Separacion, status: SeparacionStatus) {
    this.actionError.set(null);
    try {
      await firstValueFrom(this.separacionService.changeStatus(separacion.id, status));
      this.separacionesResource.reload();
    } catch (error) {
      this.actionError.set(errorMessage(error, 'Error al cambiar estado'));
    }
  }

  async cancel(separacion: Separacion) {
    this.actionError.set(null);
    try {
      await firstValueFrom(this.separacionService.cancel(separacion.id));
      this.separacionesResource.reload();
      this.menuResource.reload();
    } catch (error) {
      this.actionError.set(errorMessage(error, 'Error al cancelar'));
    }
  }
}
