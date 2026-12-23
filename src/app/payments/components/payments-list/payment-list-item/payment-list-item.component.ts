import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, computed, input, output } from '@angular/core';

import { ContentPayment, PaymentType } from '../../../interfaces/payments.inteface';
import { PAYMENT_TYPE_LABELS, paymentState } from '../../../utils/payment-labels';

@Component({
  selector: 'tr[app-payment-list-item]',
  imports: [DatePipe, CurrencyPipe],
  templateUrl: './payment-list-item.component.html',
})
export class PaymentListItemComponent {
  readonly payment = input.required<ContentPayment>();
  readonly viewDetails = output<ContentPayment>();
  readonly createVoucher = output<ContentPayment>();

  protected readonly paymentType = PaymentType;
  protected readonly typeLabel = computed(() => PAYMENT_TYPE_LABELS[this.payment().paymentType]);
  protected readonly state = computed(() => paymentState(this.payment().state));
}
