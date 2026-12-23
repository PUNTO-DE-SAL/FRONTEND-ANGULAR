import { Component, input, output, ChangeDetectionStrategy } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { Voucher } from '@vouchers/interfaces/voucher.interface';

@Component({
  selector: 'app-voucher-card',
  standalone: true,
  imports: [DatePipe, DecimalPipe],
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './voucher-card.component.html',
})
export class VoucherCardComponent {
  voucher = input.required<Voucher>();

  preview   = output<Voucher>();
  openPdf   = output<Voucher>();
  copyLink  = output<Voucher>();

  label(): string {
    return this.voucher().voucherType === 'RECEIPT' ? 'Boleta' : 'Factura';
  }

  serieNumero(): string {
    const v = this.voucher();
    return `${v.series ?? '—'}-${String(v.number ?? '').padStart(6, '0')}`;
  }
}
