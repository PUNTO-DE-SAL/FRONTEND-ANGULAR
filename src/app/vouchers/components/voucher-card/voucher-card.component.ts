import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, computed, input, output } from '@angular/core';

import { Voucher } from '@vouchers/interfaces/voucher.interface';
import {
  canVoid,
  isWaiting,
  VOUCHER_STATUS,
  voucherNumber,
  voucherTypeLabel,
} from '@vouchers/utils/voucher-labels';

@Component({
  selector: 'app-voucher-card',
  host: { class: 'block' },
  imports: [DatePipe, DecimalPipe],
  templateUrl: './voucher-card.component.html',
})
export class VoucherCardComponent {
  readonly voucher = input.required<Voucher>();
  /** Solo gerencia anula */
  readonly allowVoid = input(false);
  readonly busy = input(false);

  readonly preview = output<Voucher>();
  readonly openPdf = output<Voucher>();
  readonly copyLink = output<Voucher>();
  readonly refresh = output<Voucher>();
  readonly voidRequested = output<Voucher>();

  protected readonly label = computed(() => voucherTypeLabel(this.voucher()));
  protected readonly number = computed(() => voucherNumber(this.voucher()));
  protected readonly status = computed(() => VOUCHER_STATUS[this.voucher().status]);
  protected readonly waiting = computed(() => isWaiting(this.voucher()));
  protected readonly voidable = computed(() => this.allowVoid() && canVoid(this.voucher()));
}
