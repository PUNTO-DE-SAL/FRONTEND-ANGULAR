import { TitleCasePipe } from '@angular/common';
import { Component, computed, input, output } from '@angular/core';

import { CartItem } from '@orders/services/order-cart.service';

@Component({
  selector: 'app-order-summary-item',
  host: { class: 'block' },
  imports: [TitleCasePipe],
  templateUrl: './order-summary-item.component.html',
})
export class OrderSummaryItemComponent {
  readonly cartItem = input.required<CartItem>();
  readonly updateQuantity = output<number>();
  readonly removeItem = output<void>();

  protected readonly served = computed(() => this.cartItem().servedQuantity ?? 0);
  /** Unidades que cocina todavía no preparó y se pueden quitar. */
  protected readonly pending = computed(() => this.cartItem().quantity - this.served());
}
