import { Component, input, output, ChangeDetectionStrategy } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { Voucher } from '@vouchers/interfaces/voucher.interface';

@Component({
  selector: 'app-voucher-preview-modal',
  standalone: true,
  imports: [DatePipe, DecimalPipe],
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './voucher-preview-modal.component.html',
})
export class VoucherPreviewModalComponent {
  voucher   = input<Voucher | null>(null);
  closed    = output<void>();
  copyLink  = output<Voucher>();

  label(): string {
    return this.voucher()?.voucherType === 'RECEIPT' ? 'Boleta' : 'Factura';
  }

  serieNumero(): string {
    const v = this.voucher();
    if (!v) return '';
    return `${v.series ?? '—'}-${String(v.number ?? '').padStart(6, '0')}`;
  }

  qrUrl(): string {
    const v = this.voucher();
    if (!v) return '';
    const data = encodeURIComponent(v.qrCodeString || v.pdfUrl);
    return `https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=${data}`;
  }
}
