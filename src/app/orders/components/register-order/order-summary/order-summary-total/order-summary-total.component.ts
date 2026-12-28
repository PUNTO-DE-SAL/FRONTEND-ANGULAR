import { Component, inject } from '@angular/core';

import { OrderCartService } from '@src/app/orders/services/order-cart.service';
import { OrderTotalComponent } from '../../../order-total/order-total.component';

@Component({
  selector: 'app-order-summary-total',
  imports: [OrderTotalComponent],
  template: `<app-order-total class="block pt-2" [total]="cart.total()" [linesTotal]="cart.linesTotal()" />`,
})
export class OrderSummaryTotalComponent {
  protected readonly cart = inject(OrderCartService);
}
