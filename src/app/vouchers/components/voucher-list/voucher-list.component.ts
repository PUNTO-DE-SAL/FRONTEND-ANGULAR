import { Component, input, ChangeDetectionStrategy } from '@angular/core';
import { Voucher } from '@vouchers/interfaces/voucher.interface';
import { VoucherListItemComponent } from './voucher-list-item/voucher-list-item.component';
import { PaginationComponent } from '@shared/components/pagination/pagination.component';

@Component({
  selector: 'app-voucher-list',
  imports: [VoucherListItemComponent, PaginationComponent],
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './voucher-list.component.html',
})
export class VoucherListComponent {
  vouchers = input.required<Voucher[]>();
  currentPage = input<number>(1);
  totalPages = input<number>(1);

  openPdf(url: string) {
    window.open(url, '_blank');
  }
}
