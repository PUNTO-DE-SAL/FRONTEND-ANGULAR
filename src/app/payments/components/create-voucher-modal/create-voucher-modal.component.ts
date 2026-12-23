import { DatePipe } from '@angular/common';
import {
  Component,
  computed,
  DestroyRef,
  inject,
  input,
  linkedSignal,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { firstValueFrom, timer } from 'rxjs';

import { ClientSelectorComponent } from '@clients/components/client-selector/client-selector.component';
import { Client, DocumentType } from '@clients/interfaces/client.interface';
import { ClientService } from '@clients/service/client.service';
import { chargedQuantities, roundMoney, splitIgv } from '@orders/utils/order-pricing';
import { errorMessage } from '@shared/utils/http-error.utils';
import {
  CreateVoucherRequest,
  NubefactItem,
  VoucherType,
} from '@vouchers/interfaces/nubefact.interface';
import { VoucherService } from '@vouchers/services/voucher.service';
import { ContentPayment, PaymentCustomer } from '../../interfaces/payments.inteface';
import { PAYMENT_TYPE_LABELS } from '../../utils/payment-labels';

@Component({
  selector: 'app-create-voucher-modal',
  imports: [DatePipe, ClientSelectorComponent],
  templateUrl: './create-voucher-modal.component.html',
})
export class CreateVoucherModalComponent {
  private readonly voucherService = inject(VoucherService);
  private readonly clientService = inject(ClientService);
  private readonly destroyRef = inject(DestroyRef);

  readonly payment = input.required<ContentPayment>();
  readonly close = output<void>();

  protected readonly VoucherType = VoucherType;
  protected readonly clientSelector = viewChild.required(ClientSelectorComponent);
  protected readonly typeLabel = computed(() => PAYMENT_TYPE_LABELS[this.payment().paymentType]);

  readonly voucherType = signal<VoucherType>(VoucherType.RECEIPT);
  /** Cliente elegido aquí cuando el cobro se registró sin uno */
  readonly selectedClient = signal<Client | null>(null);

  readonly isProcessing = signal(false);
  readonly successMessage = signal('');
  /** Se borra al corregir el tipo de comprobante o el cliente */
  readonly errorMessage = linkedSignal<unknown, string>({
    source: () => [this.voucherType(), this.selectedClient()],
    computation: () => '',
  });

  async generateVoucher() {
    const payment = this.payment();
    if (!payment.order?.productOrders?.length) {
      this.errorMessage.set('El pago no tiene productos asociados');
      return;
    }
    if (!payment.customer && !payment.customerId && !this.selectedClient()) {
      this.errorMessage.set('Seleccione el cliente para emitir el comprobante');
      return;
    }

    this.isProcessing.set(true);
    this.errorMessage.set('');
    try {
      // El backend incluye el objeto `customer` completo en la respuesta
      const client = payment.customer
        ? this._paymentCustomerToClient(payment.customer)
        : (this.selectedClient() ??
          (await firstValueFrom(this.clientService.getClientById(payment.customerId))));

      await firstValueFrom(
        this.voucherService.createVoucher(
          // Con paymentId el backend asocia el comprobante al pago
          { ...this._buildVoucherRequest(payment, client), paymentId: payment.id },
          this.voucherType(),
        ),
      );
      this.successMessage.set('Comprobante generado exitosamente');
      timer(2000)
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe(() => this.close.emit());
    } catch (error) {
      this.errorMessage.set(errorMessage(error, 'Error al generar el comprobante electrónico'));
    } finally {
      this.isProcessing.set(false);
    }
  }

  // ── Helpers privados ─────────────────────────────────────────────

  /** Adapta el PaymentCustomer (API) al tipo Client (frontend) */
  private _paymentCustomerToClient(c: PaymentCustomer): Client {
    return {
      id:              c.id,
      name:            c.name,
      lastname:        c.lastname,
      phone:           c.phone,
      documentNumber:  c.documentNumber,
      documentType:    (c.documentType as DocumentType) ?? DocumentType.DNI,
      email:           c.email,
      departament:     c.departament,
      province:        c.province,
      district:        c.district,
      completeAddress: c.completeAddress,
    };
  }

  private _buildVoucherRequest(
    payment: ContentPayment,
    client:  Client
  ): CreateVoucherRequest {
    // Solo se facturan las unidades cobradas: las entradas incluidas con un
    // segundo no llevan importe y el total coincide con lo que pagó el cliente
    const lines   = payment.order.productOrders;
    const charged = chargedQuantities(
      lines.map((line) => ({
        typeName:  line.productTypeName,
        quantity:  line.quantity,
        unitPrice: line.unitPrice,
      }))
    );

    const items: NubefactItem[] = lines.flatMap((product, index) => {
      const cantidad = charged[index];
      if (cantidad === 0) return [];

      const precioUnit = product.unitPrice;
      const itemTotal  = roundMoney(precioUnit * cantidad);
      const { subtotal: itemGravada, igv: itemIgv } = splitIgv(itemTotal);
      const valorUnit  = itemGravada / cantidad;

      return [{
        unidad_de_medida:       'NIU',
        codigo:                 String(product.productId).padStart(3, '0'),
        codigo_producto_sunat:  '51121703',
        descripcion:            product.productName,
        cantidad:               cantidad,
        valor_unitario:         parseFloat(valorUnit.toFixed(10)),
        precio_unitario:        parseFloat(precioUnit.toFixed(2)),
        subtotal:               parseFloat(itemGravada.toFixed(2)),
        tipo_de_igv:            1,
        igv:                    parseFloat(itemIgv.toFixed(2)),
        total:                  parseFloat(itemTotal.toFixed(2)),
        anticipo_regularizacion: false,
      }];
    });

    const totalGravada     = items.reduce((s, i) => s + i.subtotal, 0);
    const totalIgv         = items.reduce((s, i) => s + i.igv, 0);
    const totalCalculado   = items.reduce((s, i) => s + i.total, 0);

    if (roundMoney(totalCalculado) !== roundMoney(payment.amount / 100)) {
      throw new Error(
        `El detalle suma S/ ${totalCalculado.toFixed(2)} pero se cobró S/ ${(payment.amount / 100).toFixed(2)}`
      );
    }

    const today         = new Date();
    const fechaEmision  = `${today.getDate()}-${today.getMonth() + 1}-${today.getFullYear()}`;
    // El backend auto-incrementa el número real; este valor es sobrescrito
    const numero        = 0;

    let tipoDocumento: number;
    let numeroDocumento: string;

    if (this.voucherType() === VoucherType.RECEIPT) {
      tipoDocumento   = client.documentType === DocumentType.RUC ? 6 : 1;
      numeroDocumento = client.documentNumber;
    } else {
      if (client.documentType !== DocumentType.RUC) {
        throw new Error('Para emitir facturas se requiere un cliente con RUC');
      }
      tipoDocumento   = 6;
      numeroDocumento = client.documentNumber;
    }

    const denominacion = `${client.name} ${client.lastname}`.trim();
    const direccion    = client.completeAddress ||
      `${client.district}, ${client.province}, ${client.departament}`.trim();

    return {
      serie:                          this.voucherType() === VoucherType.RECEIPT ? 'BBB1' : 'FFF1',
      numero,
      sunat_transaction:              1,
      cliente_tipo_de_documento:      tipoDocumento,
      cliente_numero_de_documento:    numeroDocumento,
      cliente_denominacion:           denominacion,
      cliente_direccion:              direccion,
      cliente_email:                  client.email || 'cliente@example.com',
      fecha_de_emision:               fechaEmision,
      moneda:                         1,
      porcentaje_de_igv:              18.0,
      total_gravada:                  parseFloat(totalGravada.toFixed(2)),
      total_igv:                      parseFloat(totalIgv.toFixed(2)),
      total:                          parseFloat(totalCalculado.toFixed(2)),
      observaciones:                  payment.description || '',
      enviar_automaticamente_a_la_sunat: false,
      enviar_automaticamente_al_cliente: true,
      items,
    };
  }
}
