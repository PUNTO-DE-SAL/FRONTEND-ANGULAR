import { DecimalPipe } from '@angular/common';
import { Component, computed, input, model, signal } from '@angular/core';

import { KpiCardComponent } from '@shared/components/kpi-card/kpi-card.component';
import { PageHeaderComponent } from '@shared/components/page-header/page-header.component';
import { PaginationComponent } from '@shared/components/pagination/pagination.component';
import { ContentPayment, PaymentType } from '../../interfaces/payments.inteface';
import { PAYMENT_TYPE_LABELS, paymentState } from '../../utils/payment-labels';
import { CreateVoucherModalComponent } from '../create-voucher-modal/create-voucher-modal.component';
import { PaymentViewComponent } from '../payment-view/payment-view.component';
import { PaymentListItemComponent } from './payment-list-item/payment-list-item.component';

@Component({
  selector: 'app-payments-list',
  imports: [
    PaginationComponent,
    PageHeaderComponent,
    KpiCardComponent,
    PaymentListItemComponent,
    PaymentViewComponent,
    CreateVoucherModalComponent,
    DecimalPipe,
  ],
  templateUrl: './payments-list.component.html',
})
export class PaymentsListComponent {
  readonly payments = input.required<ContentPayment[]>();
  readonly isLoading = input(false);
  readonly isLoaded = input(true);
  readonly currentPage = input(1);
  readonly totalPages = input(1);
  readonly totalElements = input(0);

  readonly search = model('');
  readonly status = model<string | null>(null);
  readonly paymentType = model<PaymentType | null>(null);

  protected readonly paidCount = computed(
    () => this.payments().filter(({ state }) => state === 'paid').length,
  );
  protected readonly pendingCount = computed(
    () => this.payments().filter(({ state }) => state === 'pending').length,
  );
  protected readonly totalAmount = computed(() =>
    this.payments()
      .filter(({ state }) => state === 'paid')
      .reduce((total, { amount }) => total + amount / 100, 0),
  );

  protected readonly statusOptions = [
    { value: null, label: 'Todos' },
    { value: 'paid', label: paymentState('paid').label },
    { value: 'pending', label: paymentState('pending').label },
  ];
  protected readonly typeOptions = [
    { value: null, label: 'Todos' },
    { value: PaymentType.MOBILE_WALLET, label: PAYMENT_TYPE_LABELS[PaymentType.MOBILE_WALLET] },
    { value: PaymentType.CASH, label: PAYMENT_TYPE_LABELS[PaymentType.CASH] },
  ];
  protected readonly statusLabel = computed(
    () => this.statusOptions.find(({ value }) => value === this.status())?.label,
  );
  protected readonly typeLabel = computed(
    () => this.typeOptions.find(({ value }) => value === this.paymentType())?.label,
  );

  protected readonly selectedPayment = signal<ContentPayment | null>(null);
  protected readonly voucherPayment = signal<ContentPayment | null>(null);
}
