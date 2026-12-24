import { Component, computed, inject, input, output, signal } from '@angular/core';
import { form, FormField, FormRoot, maxLength, minLength, required } from '@angular/forms/signals';
import { firstValueFrom } from 'rxjs';

import { serverError } from '@shared/utils/http-error.utils';
import { Voucher } from '@vouchers/interfaces/voucher.interface';
import { VoucherService } from '@vouchers/services/voucher.service';
import { voucherNumber, voucherTypeLabel } from '@vouchers/utils/voucher-labels';

@Component({
  selector: 'app-void-voucher-modal',
  imports: [FormField, FormRoot],
  templateUrl: './void-voucher-modal.component.html',
})
export class VoidVoucherModalComponent {
  private readonly voucherService = inject(VoucherService);

  readonly voucher = input.required<Voucher>();
  readonly voided = output<void>();
  readonly closed = output<void>();

  protected readonly title = computed(
    () => `${voucherTypeLabel(this.voucher())} ${voucherNumber(this.voucher())}`,
  );

  protected readonly voidForm = form(
    signal({ reason: '' }),
    (path) => {
      required(path.reason);
      minLength(path.reason, 3);
      maxLength(path.reason, 100);
    },
    {
      submission: {
        action: async (field) => {
          try {
            await firstValueFrom(
              this.voucherService.void(this.voucher().id, field.reason().value().trim()),
            );
            this.voided.emit();
            return undefined;
          } catch (error) {
            return serverError(error, 'No se pudo anular el comprobante');
          }
        },
      },
    },
  );
}
