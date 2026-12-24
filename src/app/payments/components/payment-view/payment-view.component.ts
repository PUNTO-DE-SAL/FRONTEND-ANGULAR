import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, computed, input, output } from '@angular/core';

import { ContentPayment } from '../../interfaces/payments.inteface';
import { PAYMENT_TYPE_LABELS, paymentState } from '../../utils/payment-labels';
import { OrderPlacePipe } from '@orders/utils/order-place.pipe';

@Component({
  selector: 'app-payment-view',
  imports: [OrderPlacePipe, DatePipe, CurrencyPipe],
  templateUrl: './payment-view.component.html',
})
export class PaymentViewComponent {
  readonly payment = input.required<ContentPayment>();
  readonly close = output<void>();

  protected readonly typeLabel = computed(() => PAYMENT_TYPE_LABELS[this.payment().paymentType]);
  protected readonly state = computed(() => paymentState(this.payment().state));
}
