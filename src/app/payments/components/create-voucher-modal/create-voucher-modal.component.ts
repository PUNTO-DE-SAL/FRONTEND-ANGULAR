import { DatePipe } from '@angular/common';
import { Component, computed, inject, input, linkedSignal, output, signal, viewChild } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { firstValueFrom } from 'rxjs';

import { ClientSelectorComponent } from '@clients/components/client-selector/client-selector.component';
import { Client } from '@clients/interfaces/client.interface';
import { ClientMapper } from '@clients/mapper/client.mapper';
import { errorMessage } from '@shared/utils/http-error.utils';
import { valueOr } from '@shared/utils/resource.utils';
import { BillingSettings, Voucher, VoucherType } from '@vouchers/interfaces/voucher.interface';
import { VoucherService } from '@vouchers/services/voucher.service';
import { voucherNumber, voucherTypeLabel } from '@vouchers/utils/voucher-labels';
import { ContentPayment } from '../../interfaces/payments.inteface';
import { PAYMENT_TYPE_LABELS } from '../../utils/payment-labels';

/** El backend arma el detalle, calcula el IGV y numera; aquí solo se elige el tipo y el cliente. */
@Component({
  selector: 'app-create-voucher-modal',
  imports: [DatePipe, ClientSelectorComponent],
  templateUrl: './create-voucher-modal.component.html',
})
export class CreateVoucherModalComponent {
  private readonly voucherService = inject(VoucherService);

  readonly payment = input.required<ContentPayment>();
  readonly close = output<void>();
  readonly voucherIssued = output<Voucher>();

  protected readonly clientSelector = viewChild.required(ClientSelectorComponent);
  protected readonly typeLabel = computed(() => PAYMENT_TYPE_LABELS[this.payment().paymentType]);

  protected readonly settingsResource = rxResource({ stream: () => this.voucherService.fetchSettings() });
  protected readonly settings = computed(() => valueOr<BillingSettings | null>(this.settingsResource, null));

  readonly voucherType = signal<VoucherType>('RECEIPT');
  /** Reemplaza al cliente del pago */
  readonly selectedClient = signal<Client | null>(null);
  protected readonly client = computed(() => this.selectedClient() ?? this.payment().customer ?? null);

  protected readonly needsLookup = computed(() => {
    const client = this.client();
    return !!client && ClientMapper.needsLookup(client);
  });

  readonly isProcessing = signal(false);
  readonly issued = signal<Voucher | null>(null);
  protected readonly issuedName = computed(() => {
    const voucher = this.issued();
    return voucher ? `${voucherTypeLabel(voucher)} ${voucherNumber(voucher)}` : '';
  });
  /** Se borra al corregir el tipo de comprobante o el cliente */
  readonly errorMessage = linkedSignal<unknown, string>({
    source: () => [this.voucherType(), this.selectedClient()],
    computation: () => '',
  });

  async generateVoucher() {
    if (this.isProcessing() || this.issued()) return;
    this.isProcessing.set(true);
    this.errorMessage.set('');
    try {
      const voucher = await firstValueFrom(
        this.voucherService.issue({
          paymentId: this.payment().id,
          type: this.voucherType(),
          customerId: this.selectedClient()?.id ?? null,
        }),
      );
      this.issued.set(voucher);
      this.voucherIssued.emit(voucher);
    } catch (error) {
      this.errorMessage.set(errorMessage(error, 'Error al generar el comprobante electrónico'));
    } finally {
      this.isProcessing.set(false);
    }
  }
}
