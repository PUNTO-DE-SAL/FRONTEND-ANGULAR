import { Component, computed, inject, signal, viewChild } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { HttpErrorResponse } from '@angular/common/http';
import { catchError, map, Observable, of } from 'rxjs';

import { LoadErrorComponent } from '@shared/components/load-error/load-error.component';
import { PaginationService } from '@shared/components/pagination/pagination.service';
import { debouncedSignal, valueOr } from '@shared/utils/resource.utils';
import { PaymentsListComponent } from '../../components/payments-list/payments-list.component';
import { VoucherAlertComponent } from '../../components/voucher-alert/voucher-alert.component';
import { ContentPayment, PaymentType, RESTPayment } from '../../interfaces/payments.inteface';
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

  protected readonly currentPage = this.pagination.currentPage;
  protected readonly status = signal<string | null>(null);
  protected readonly paymentType = signal<PaymentType | null>(null);
  protected readonly withoutVoucher = signal(false);
  protected readonly search = signal('');
  private readonly voucherAlert = viewChild(VoucherAlertComponent);
  /** ID buscado; los demás filtros no se aplican a una búsqueda por ID. */
  private readonly searchedId = debouncedSignal(
    computed(() => this.search().replace(/\D/g, '')),
    500,
  );

  protected readonly paymentsResource = rxResource({
    params: () => {
      const id = Number(this.searchedId());
      if (id) return { id };
      return {
        page: this.currentPage(),
        status: this.status(),
        paymentType: this.paymentType(),
        withoutVoucher: this.withoutVoucher(),
      };
    },
    stream: ({ params }): Observable<PaymentPage> =>
      'id' in params ? this.findById(params.id!) : this.paymentsService.fetchPayments(params),
  });

  protected readonly result = computed(() =>
    valueOr<PaymentPage>(this.paymentsResource, { content: [], totalPages: 1, totalElements: 0 }),
  );

  protected onStatusFilter(status: string | null) {
    this.status.set(status);
    this.pagination.resetPage();
  }

  protected onTypeFilter(type: PaymentType | null) {
    this.paymentType.set(type);
    this.pagination.resetPage();
  }

  protected onWithoutVoucherFilter(only: boolean) {
    this.withoutVoucher.set(only);
    this.pagination.resetPage();
  }

  protected onVoucherIssued() {
    this.paymentsResource.reload();
    this.voucherAlert()?.reload();
  }

  private findById(id: number): Observable<PaymentPage> {
    const toPage = (content: ContentPayment[]) => ({
      content,
      totalPages: 1,
      totalElements: content.length,
    });
    return this.paymentsService.fetchPaymentById(id).pipe(
      map((payment) => toPage([payment])),
      catchError((error: HttpErrorResponse) => {
        if (error.status === 404) return of(toPage([]));
        throw error;
      }),
    );
  }
}
