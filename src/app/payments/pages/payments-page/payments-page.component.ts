import { Component, computed, inject, signal, viewChild, WritableSignal } from '@angular/core';
import { rxResource, takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { debounceTime } from 'rxjs';

import { LoadErrorComponent } from '@shared/components/load-error/load-error.component';
import { PaginationService } from '@shared/components/pagination/pagination.service';
import { OrderSyncService } from '@shared/services/order-sync.service';
import { ANY_DATE } from '@shared/utils/date-range.utils';
import { debouncedSignal, valueOr } from '@shared/utils/resource.utils';
import { PaymentsListComponent } from '../../components/payments-list/payments-list.component';
import { VoucherAlertComponent } from '../../components/voucher-alert/voucher-alert.component';
import { PaymentType, RESTPayment } from '../../interfaces/payments.inteface';
import { PaymentsService } from '../../services/payments.service';

type PaymentPage = Pick<RESTPayment, 'content' | 'totalPages' | 'totalElements'>;

@Component({
  selector: 'app-payments-page',
  imports: [PaymentsListComponent, LoadErrorComponent, VoucherAlertComponent],
  templateUrl: './payments-page.component.html',
})
export class PaymentsPageComponent {
  private readonly paymentsService = inject(PaymentsService);
  private readonly pagination = inject(PaginationService);
  private readonly voucherAlert = viewChild(VoucherAlertComponent);

  protected readonly currentPage = this.pagination.currentPage;
  protected readonly status = signal<string | null>(null);
  protected readonly paymentType = signal<PaymentType | null>(null);
  protected readonly withoutVoucher = signal(false);
  protected readonly dates = signal(ANY_DATE);
  protected readonly search = signal('');
  protected readonly tableNumber = signal<number | null>(null);
  private readonly searched = debouncedSignal(this.search, 500);
  private readonly searchedTable = debouncedSignal(this.tableNumber, 500);

  protected readonly paymentsResource = rxResource({
    params: () => ({
      page: this.currentPage(),
      status: this.status(),
      paymentType: this.paymentType(),
      withoutVoucher: this.withoutVoucher(),
      dates: this.dates(),
      search: this.searched().trim(),
      tableNumber: this.searchedTable(),
    }),
    stream: ({ params }) => this.paymentsService.fetchPayments(params),
  });

  protected readonly result = computed(() =>
    valueOr<PaymentPage>(this.paymentsResource, { content: [], totalPages: 1, totalElements: 0 }),
  );

  constructor() {
    // Cobros de otras cajas
    inject(OrderSyncService)
      .orderUpdates$.pipe(debounceTime(500), takeUntilDestroyed())
      .subscribe(() => this.paymentsResource.reload());
  }

  /** Cambia un filtro y vuelve a la primera página. */
  protected apply<T>(filter: WritableSignal<T>, value: T) {
    filter.set(value);
    this.pagination.resetPage();
  }

  protected onVoucherIssued() {
    this.paymentsResource.reload();
    this.voucherAlert()?.reload();
  }
}
