import { Component, computed, input } from '@angular/core';

import { roundMoney } from '../../utils/order-pricing';

/** Total del pedido. Si hay entradas incluidas con un segundo, muestra cuánto se descontó. */
@Component({
  selector: 'app-order-total',
  template: `
    <div class="space-y-2 text-sm">
      @if (included() > 0) {
        <div class="flex justify-between gap-3 text-text-secondary">
          <span>Subtotal</span>
          <span class="font-mono whitespace-nowrap">S/ {{ linesTotal().toFixed(2) }}</span>
        </div>
        <div class="flex justify-between gap-3 text-text-secondary">
          <span>Entradas incluidas con segundos</span>
          <span class="font-mono whitespace-nowrap">- S/ {{ included().toFixed(2) }}</span>
        </div>
      }
      <div class="flex justify-between font-bold text-base text-text-primary border-t border-border pt-2 mt-1">
        <span>Total</span>
        <span class="font-mono text-brand">S/ {{ total().toFixed(2) }}</span>
      </div>
    </div>
  `,
})
export class OrderTotalComponent {
  /** Lo que se cobra */
  readonly total = input.required<number>();
  /** Suma de todas las líneas, sin descontar las entradas incluidas */
  readonly linesTotal = input.required<number>();

  protected readonly included = computed(() => roundMoney(this.linesTotal() - this.total()));
}
