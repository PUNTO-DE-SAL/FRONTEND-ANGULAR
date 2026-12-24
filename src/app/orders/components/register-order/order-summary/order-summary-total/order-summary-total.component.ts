import { Component, inject } from '@angular/core';
import { OrderCartService } from '@src/app/orders/services/order-cart.service';

@Component({
  selector: 'app-order-summary-total',
  imports: [],
  templateUrl: './order-summary-total.component.html',
})
export class OrderSummaryTotalComponent {
  private orderCartService = inject(OrderCartService);

  subtotal = this.orderCartService.subtotal;
  tax = this.orderCartService.tax;
  total = this.orderCartService.total;
}
