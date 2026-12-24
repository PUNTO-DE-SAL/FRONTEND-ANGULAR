import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, computed, input, output } from '@angular/core';

import { Voucher } from '@vouchers/interfaces/voucher.interface';
import { VOUCHER_STATUS, voucherNumber, voucherTypeLabel } from '@vouchers/utils/voucher-labels';

@Component({
  selector: 'app-voucher-preview-modal',
  imports: [DatePipe, DecimalPipe],
  templateUrl: './voucher-preview-modal.component.html',
})
export class VoucherPreviewModalComponent {
  readonly voucher = input.required<Voucher>();
  readonly closed = output<void>();
  readonly copyLink = output<Voucher>();

  protected readonly label = computed(() => voucherTypeLabel(this.voucher()));
  protected readonly number = computed(() => voucherNumber(this.voucher()));
  protected readonly status = computed(() => VOUCHER_STATUS[this.voucher().status]);
}
