import { Component, computed, inject, output, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { firstValueFrom } from 'rxjs';

import { AuthService } from '@auth/services/auth.service';
import { LoadErrorComponent } from '@shared/components/load-error/load-error.component';
import { errorMessage } from '@shared/utils/http-error.utils';
import { valueOr } from '@shared/utils/resource.utils';
import { Voucher } from '@vouchers/interfaces/voucher.interface';
import { VoucherService } from '@vouchers/services/voucher.service';
import { VOUCHER_STATUS, voucherNumber, voucherTypeLabel } from '@vouchers/utils/voucher-labels';
import { ContentPayment } from '../../interfaces/payments.inteface';
import { PaymentsService } from '../../services/payments.service';
import { CreateVoucherModalComponent } from '../create-voucher-modal/create-voucher-modal.component';

const MAX_VISIBLE = 5;

/** Comprobantes que no se resuelven solos. Solo lo ve quien puede emitirlos. */
@Component({
  selector: 'app-voucher-alert',
  imports: [LoadErrorComponent, CreateVoucherModalComponent],
  templateUrl: './voucher-alert.component.html',
})
export class VoucherAlertComponent {
  private readonly voucherService = inject(VoucherService);
  private readonly paymentsService = inject(PaymentsService);
  private readonly auth = inject(AuthService);

  /** Cambió el comprobante de algún pago */
  readonly resolved = output<void>();

  protected readonly statusOf = VOUCHER_STATUS;
  protected readonly resource = rxResource({
    params: () => (this.auth.hasRole('CAJERO', 'GERENTE') ? true : undefined),
    stream: () => this.voucherService.fetchUnresolved(),
  });
  protected readonly vouchers = computed(() => valueOr<Voucher[]>(this.resource, []));
  protected readonly visible = computed(() => this.vouchers().slice(0, MAX_VISIBLE));
  protected readonly hidden = computed(() => this.vouchers().length - this.visible().length);

  protected readonly busyId = signal<number | null>(null);
  protected readonly actionError = signal('');
  protected readonly reissuing = signal<ContentPayment | null>(null);

  reload() {
    this.resource.reload();
  }

  protected nameOf(voucher: Voucher): string {
    return `${voucherTypeLabel(voucher)} ${voucherNumber(voucher)}`;
  }

  protected retry(voucher: Voucher) {
    return this.run(voucher, async () => {
      try {
        await firstValueFrom(this.voucherService.refresh(voucher.id));
      } finally {
        this.onChanged();
      }
    });
  }

  protected reissue(voucher: Voucher) {
    return this.run(voucher, async () => {
      this.reissuing.set(await firstValueFrom(this.paymentsService.fetchPaymentById(voucher.paymentId!)));
    });
  }

  protected onChanged() {
    this.reload();
    this.resolved.emit();
  }

  private async run(voucher: Voucher, action: () => Promise<void>) {
    if (this.busyId() !== null) return;
    this.busyId.set(voucher.id);
    this.actionError.set('');
    try {
      await action();
    } catch (error) {
      this.actionError.set(errorMessage(error, 'No se pudo resolver el comprobante'));
    } finally {
      this.busyId.set(null);
    }
  }
}
