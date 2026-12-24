import { Component, computed, DestroyRef, inject, signal, WritableSignal } from '@angular/core';
import { rxResource, takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { firstValueFrom, timer } from 'rxjs';

import { AuthService } from '@auth/services/auth.service';
import { VoidVoucherModalComponent } from '@vouchers/components/void-voucher-modal/void-voucher-modal.component';
import { errorMessage } from '@shared/utils/http-error.utils';
import { VoucherService } from '@vouchers/services/voucher.service';
import { PaginationService } from '@shared/components/pagination/pagination.service';
import { PaginationComponent } from '@shared/components/pagination/pagination.component';
import { PageHeaderComponent } from '@shared/components/page-header/page-header.component';
import { KpiCardComponent } from '@shared/components/kpi-card/kpi-card.component';
import { VoucherCardComponent } from '@vouchers/components/voucher-card/voucher-card.component';
import { VoucherPreviewModalComponent } from '@vouchers/components/voucher-preview-modal/voucher-preview-modal.component';
import { DecimalPipe } from '@angular/common';
import { LoadErrorComponent } from '@shared/components/load-error/load-error.component';
import { debouncedSignal, valueOr } from '@shared/utils/resource.utils';
import { BillingSettings, RESTVoucher, Voucher, VoucherStatus } from '@vouchers/interfaces/voucher.interface';
import { SkeletonComponent } from '@shared/components/skeleton/skeleton.component';
import { VOUCHER_STATUS } from '@vouchers/utils/voucher-labels';
import { DateFilterComponent } from '@shared/components/date-filter/date-filter.component';
import { ANY_DATE } from '@shared/utils/date-range.utils';

@Component({
  selector: 'app-vouchers-page',
  imports: [
    DateFilterComponent,
    SkeletonComponent,
    DecimalPipe,
    PaginationComponent,
    PageHeaderComponent,
    KpiCardComponent,
    VoucherCardComponent,
    VoucherPreviewModalComponent,
    VoidVoucherModalComponent,
    LoadErrorComponent,
  ],
  templateUrl: './vouchers-page.component.html',
})
export default class VouchersPageComponent {
  private voucherService     = inject(VoucherService);
  readonly paginationService = inject(PaginationService);
  private destroyRef        = inject(DestroyRef);

  previewVoucher = signal<Voucher | null>(null);
  copied         = signal(false);
  voidingVoucher = signal<Voucher | null>(null);
  busyId         = signal<number | null>(null);
  actionError    = signal('');

  readonly canVoid = inject(AuthService).hasRole('GERENTE');

  private readonly settingsResource = rxResource({ stream: () => this.voucherService.fetchSettings() });
  readonly settings = computed(() => valueOr<BillingSettings | null>(this.settingsResource, null));

  protected readonly search = signal('');
  private readonly searched = debouncedSignal(this.search, 400);
  protected readonly status = signal<VoucherStatus | null>(null);
  protected readonly dates = signal(ANY_DATE);
  protected readonly statusOptions = Object.entries(VOUCHER_STATUS).map(([value, { label }]) => ({
    value: value as VoucherStatus,
    label,
  }));
  protected readonly isFiltered = computed(
    () => !!(this.search().trim() || this.status() || this.dates().from || this.dates().to),
  );

  readonly vouchersResource = rxResource({
    params: () => ({
      page: this.paginationService.currentPage(),
      search: this.searched().trim(),
      status: this.status(),
      dates: this.dates(),
    }),
    stream: ({ params }) => this.voucherService.fetchVouchers(params),
  });

  private readonly result = computed(() => valueOr<RESTVoucher | null>(this.vouchersResource, null));
  vouchers      = computed(() => this.result()?.content ?? []);
  totalPages    = computed(() => this.result()?.totalPages ?? 1);
  totalItems    = computed(() => this.result()?.totalElements ?? 0);
  totalBoletas  = computed(() => this.vouchers().filter(v => v.voucherType === 'RECEIPT').length);
  totalFacturas = computed(() => this.vouchers().filter(v => v.voucherType === 'INVOICE').length);
  totalMonto    = computed(() => this.vouchers()
    .filter(v => v.status !== 'VOIDED' && v.status !== 'REJECTED')
    .reduce((s, v) => s + (v.total ?? 0), 0));

  /** Cambia un filtro y vuelve a la primera página. */
  protected apply<T>(filter: WritableSignal<T>, value: T) {
    filter.set(value);
    this.paginationService.resetPage();
  }

  onOpenPdf(v: Voucher) { window.open(v.pdfUrl, '_blank'); }

  async onRefresh(v: Voucher) {
    this.busyId.set(v.id);
    this.actionError.set('');
    try {
      await firstValueFrom(this.voucherService.refresh(v.id));
    } catch (error) {
      this.actionError.set(errorMessage(error, 'No se pudo actualizar el comprobante'));
    } finally {
      this.busyId.set(null);
      this.vouchersResource.reload();
    }
  }

  onVoided() {
    this.voidingVoucher.set(null);
    this.vouchersResource.reload();
  }

  async onCopyLink(v: Voucher) {
    await navigator.clipboard.writeText(v.pdfUrl);
    this.copied.set(true);
    timer(2000)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.copied.set(false));
  }
}
