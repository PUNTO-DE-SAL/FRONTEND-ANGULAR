import { Component, computed, inject, input } from '@angular/core';

import { BillingSettingsService } from '@vouchers/services/billing-settings.service';
import { splitIgv } from '../../utils/order-pricing';

/** Los precios incluyen IGV: el total no cambia, solo se desglosa. */
@Component({
  selector: 'app-igv-breakdown',
  template: `
    <div class="space-y-2 text-sm">
      @if (breakdown(); as amounts) {
        <div class="flex justify-between text-text-secondary">
          <span>Subtotal</span>
          <span class="font-mono">S/ {{ amounts.subtotal.toFixed(2) }}</span>
        </div>
        <div class="flex justify-between text-text-secondary">
          <span>IGV ({{ rate() }}%)</span>
          <span class="font-mono">S/ {{ amounts.igv.toFixed(2) }}</span>
        </div>
      }
      <div class="flex justify-between font-bold text-base text-text-primary border-t border-border pt-2 mt-1">
        <span>Total</span>
        <span class="font-mono text-brand">S/ {{ total().toFixed(2) }}</span>
      </div>
    </div>
  `,
})
export class IgvBreakdownComponent {
  readonly total = input.required<number>();

  protected readonly rate = inject(BillingSettingsService).igvRate;
  protected readonly breakdown = computed(() => {
    const rate = this.rate();
    // Con 0 el negocio vende sin IGV: no hay nada que desglosar
    return rate ? splitIgv(this.total(), rate) : null;
  });
}
