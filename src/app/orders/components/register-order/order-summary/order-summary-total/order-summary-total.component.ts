import { Component, inject } from '@angular/core';

import { OrderCartService } from '@src/app/orders/services/order-cart.service';
import { IgvBreakdownComponent } from '../../../igv-breakdown/igv-breakdown.component';

@Component({
  selector: 'app-order-summary-total',
  imports: [IgvBreakdownComponent],
  template: `<app-igv-breakdown class="block pt-2" [total]="total()" />`,
})
export class OrderSummaryTotalComponent {
  protected readonly total = inject(OrderCartService).total;
}
