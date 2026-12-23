import { Component, computed, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';

import { VoucherService } from '@vouchers/services/voucher.service';
import { PaginationService } from '@shared/components/pagination/pagination.service';
import { PaginationComponent } from '@shared/components/pagination/pagination.component';
import { PageHeaderComponent } from '@shared/components/page-header/page-header.component';
import { KpiCardComponent } from '@shared/components/kpi-card/kpi-card.component';
import { VoucherCardComponent } from '@vouchers/components/voucher-card/voucher-card.component';
import { VoucherPreviewModalComponent } from '@vouchers/components/voucher-preview-modal/voucher-preview-modal.component';
import { DecimalPipe } from '@angular/common';
import { Voucher } from '@vouchers/interfaces/voucher.interface';

@Component({
  selector: 'app-vouchers-page',
  standalone: true,
  imports: [
    DecimalPipe,
    PaginationComponent,
    PageHeaderComponent,
    KpiCardComponent,
    VoucherCardComponent,
    VoucherPreviewModalComponent,
  ],
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './vouchers-page.component.html',
})
export default class VouchersPageComponent {
  private voucherService     = inject(VoucherService);
  readonly paginationService = inject(PaginationService);

  previewVoucher = signal<Voucher | null>(null);
  copied         = signal(false);

  vouchersResource = rxResource({
    params: () => ({ page: this.paginationService.currentPage() }),
    stream: ({ params }) => this.voucherService.fetchVouchers({ page: params.page }),
  });

  vouchers      = computed(() => this.vouchersResource.value()?.content ?? []);
  totalPages    = computed(() => this.vouchersResource.value()?.totalPages ?? 1);
  totalItems    = computed(() => this.vouchersResource.value()?.totalElements ?? 0);
  totalBoletas  = computed(() => this.vouchers().filter(v => v.voucherType === 'RECEIPT').length);
  totalFacturas = computed(() => this.vouchers().filter(v => v.voucherType === 'INVOICE').length);
  totalMonto    = computed(() => this.vouchers().reduce((s, v) => s + (v.total ?? 0), 0));

  onOpenPdf(v: Voucher) { window.open(v.pdfUrl, '_blank'); }

  onCopyLink(v: Voucher) {
    navigator.clipboard.writeText(v.pdfUrl).then(() => {
      this.copied.set(true);
      setTimeout(() => this.copied.set(false), 2000);
    });
  }
}
