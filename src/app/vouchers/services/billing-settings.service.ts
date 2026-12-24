import { computed, inject, Service } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';

import { valueOr } from '@shared/utils/resource.utils';
import { BillingSettings } from '../interfaces/voucher.interface';
import { VoucherService } from './voucher.service';

/** Configuración de facturación, compartida por los pedidos y cobros en pantalla. */
@Service()
export class BillingSettingsService {
  private readonly voucherService = inject(VoucherService);
  private readonly resource = rxResource({ stream: () => this.voucherService.fetchSettings() });

  /** `null` mientras no se conozca */
  readonly settings = computed(() => valueOr<BillingSettings | null>(this.resource, null));

  /** En porcentaje; `null` mientras no se conozca, para no mostrar un desglose equivocado. */
  readonly igvRate = computed(() => this.settings()?.igvRate ?? null);
}
