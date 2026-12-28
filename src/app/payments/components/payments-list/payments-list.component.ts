import { DecimalPipe } from '@angular/common';
import { Component, computed, inject, input, model, output, signal } from '@angular/core';

import { AuthService } from '@auth/services/auth.service';
import { KpiCardComponent } from '@shared/components/kpi-card/kpi-card.component';
import { PageHeaderComponent } from '@shared/components/page-header/page-header.component';
import { PaginationComponent } from '@shared/components/pagination/pagination.component';
import { ContentPayment, PaymentType } from '../../interfaces/payments.inteface';
import { CULQI_ENABLED, PAYMENT_TYPE_LABELS, paymentState } from '../../utils/payment-labels';
import { CreateVoucherModalComponent } from '../create-voucher-modal/create-voucher-modal.component';
import { PaymentViewComponent } from '../payment-view/payment-view.component';
import { WalletQrModalComponent } from '../wallet-qr-modal/wallet-qr-modal.component';
import { PaymentListItemComponent } from './payment-list-item/payment-list-item.component';
import { SkeletonComponent } from '@shared/components/skeleton/skeleton.component';
import { DateFilterComponent } from '@shared/components/date-filter/date-filter.component';
import { CloseOnSelectDirective } from '@shared/directives/close-on-select.directive';
import { ANY_DATE } from '@shared/utils/date-range.utils';
import { SearchInputComponent } from '@tables/components/search-input/search-input.component';

@Component({
  selector: 'app-payments-list',
  imports: [
    CloseOnSelectDirective,
    DateFilterComponent,
    SearchInputComponent,
    SkeletonComponent,
    PaginationComponent,
    PageHeaderComponent,
    KpiCardComponent,
    PaymentListItemComponent,
    PaymentViewComponent,
    CreateVoucherModalComponent,
    WalletQrModalComponent,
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

  /** ID del pago, o nombre o documento del cliente */
  readonly search = model('');
  readonly tableNumber = model<number | null>(null);
  readonly dates = model(ANY_DATE);
  readonly status = model<string | null>(null);
  readonly paymentType = model<PaymentType | null>(null);

  /** Solo los pagos que todavía no tienen comprobante */
  readonly withoutVoucher = model(false);
  readonly voucherIssued = output<void>();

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

  protected readonly isFiltered = computed(
    () =>
      !!(this.search().trim() || this.tableNumber() || this.dates().from || this.dates().to) ||
      !!(this.status() || this.paymentType()),
  );

  protected readonly statusOptions = [
    { value: null, label: 'Todos los estados' },
    { value: 'paid', label: paymentState('paid').label },
    { value: 'pending', label: paymentState('pending').label },
  ];
  protected readonly typeOptions = [
    { value: null, label: 'Todos los métodos' },
    { value: PaymentType.YAPE, label: PAYMENT_TYPE_LABELS[PaymentType.YAPE] },
    { value: PaymentType.PLIN, label: PAYMENT_TYPE_LABELS[PaymentType.PLIN] },
    { value: PaymentType.MOBILE_WALLET, label: PAYMENT_TYPE_LABELS[PaymentType.MOBILE_WALLET] },
    { value: PaymentType.CASH, label: PAYMENT_TYPE_LABELS[PaymentType.CASH] },
  ].filter(({ value }) => CULQI_ENABLED || value !== PaymentType.MOBILE_WALLET);
  protected readonly statusLabel = computed(
    () => this.statusOptions.find(({ value }) => value === this.status())?.label,
  );
  protected readonly typeLabel = computed(
    () => this.typeOptions.find(({ value }) => value === this.paymentType())?.label,
  );

  protected readonly selectedPayment = signal<ContentPayment | null>(null);
  protected readonly voucherPayment = signal<ContentPayment | null>(null);

  private readonly user = inject(AuthService).user;
  /** El backend también lo restringe: estos QR deciden a qué cuenta llega el dinero */
  protected readonly canEditWalletQr = computed(
    () => this.user()?.role?.toUpperCase() === 'ADMINISTRADOR',
  );
  protected readonly editingWalletQr = signal(false);
}
