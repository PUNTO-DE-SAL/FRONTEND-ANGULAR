import { Component, computed, inject } from '@angular/core';
import { rxResource, takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';

import { AuthService } from '@auth/services/auth.service';
import { LoadErrorComponent } from '@shared/components/load-error/load-error.component';
import { WebSocketService } from '@shared/services/websocket.service';
import { valueOr } from '@shared/utils/resource.utils';
import { InventoryResponse, UNIT_OF_MEASURE_SYMBOLS } from '../../interfaces/inventory.interface';
import { InventoryService } from '../../services/inventory.service';

const MAX_VISIBLE = 5;

/** Aviso de lo que hay que reponer. Solo lo ven los puestos que manejan el inventario. */
@Component({
  selector: 'app-low-stock-alert',
  imports: [LoadErrorComponent, RouterLink],
  templateUrl: './low-stock-alert.component.html',
})
export class LowStockAlertComponent {
  private readonly service = inject(InventoryService);
  private readonly auth = inject(AuthService);

  protected readonly symbols = UNIT_OF_MEASURE_SYMBOLS;

  protected readonly resource = rxResource({
    params: () => (this.auth.hasRole('GERENTE', 'COCINERO') ? true : undefined),
    stream: () => this.service.findLowStock(),
  });
  protected readonly items = computed(() => valueOr<InventoryResponse[]>(this.resource, []));
  protected readonly visible = computed(() => this.items().slice(0, MAX_VISIBLE));
  protected readonly hidden = computed(() => this.items().length - this.visible().length);

  constructor() {
    inject(WebSocketService)
      .stockEvents$.pipe(takeUntilDestroyed())
      .subscribe(() => this.reload());
  }

  reload() {
    this.resource.reload();
  }
}
