import { Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { rxResource, takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { timer } from 'rxjs';

import { VoucherService } from '@vouchers/services/voucher.service';
import { PaginationService } from '@shared/components/pagination/pagination.service';
import { PaginationComponent } from '@shared/components/pagination/pagination.component';
import { PageHeaderComponent } from '@shared/components/page-header/page-header.component';
import { KpiCardComponent } from '@shared/components/kpi-card/kpi-card.component';
import { VoucherCardComponent } from '@vouchers/components/voucher-card/voucher-card.component';
import { VoucherPreviewModalComponent } from '@vouchers/components/voucher-preview-modal/voucher-preview-modal.component';
import { DecimalPipe } from '@angular/common';
import { LoadErrorComponent } from '@shared/components/load-error/load-error.component';
import { valueOr } from '@shared/utils/resource.utils';
import { RESTVoucher, Voucher } from '@vouchers/interfaces/voucher.interface';
import { SkeletonComponent } from '@shared/components/skeleton/skeleton.component';

@Component({
  selector: 'app-vouchers-page',
  imports: [
    SkeletonComponent,
    DecimalPipe,
    PaginationComponent,
    PageHeaderComponent,
    KpiCardComponent,
    VoucherCardComponent,
    VoucherPreviewModalComponent,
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

  readonly vouchersResource = rxResource({
    params: () => this.paginationService.currentPage(),
    stream: ({ params: page }) => this.voucherService.fetchVouchers(page),
  });

  private readonly result = computed(() => valueOr<RESTVoucher | null>(this.vouchersResource, null));
  vouchers      = computed(() => this.result()?.content ?? []);
  totalPages    = computed(() => this.result()?.totalPages ?? 1);
  totalItems    = computed(() => this.result()?.totalElements ?? 0);
  totalBoletas  = computed(() => this.vouchers().filter(v => v.voucherType === 'RECEIPT').length);
  totalFacturas = computed(() => this.vouchers().filter(v => v.voucherType === 'INVOICE').length);
  totalMonto    = computed(() => this.vouchers().reduce((s, v) => s + (v.total ?? 0), 0));

  onOpenPdf(v: Voucher) { window.open(v.pdfUrl, '_blank'); }

  async onCopyLink(v: Voucher) {
    await navigator.clipboard.writeText(v.pdfUrl);
    this.copied.set(true);
    timer(2000)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.copied.set(false));
  }
}
