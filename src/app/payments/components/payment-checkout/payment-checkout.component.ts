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
import { Client } from '@clients/interfaces/client.interface';
import { ContentOrder } from '@orders/interfaces/order.interface';
import {
  CreateCulqiOrder,
  RESTChangeStatusCulqiOrder,
  RESTCulqiOrder,
} from '@shared/interfaces/culqi.interface';
import { CulqiService } from '@shared/services/culqi.service';
import { WebSocketService } from '@shared/services/websocket.service';
import { errorMessage } from '@shared/utils/http-error.utils';
import { ContentPayment, PaymentType } from '../../interfaces/payments.inteface';
import { PaymentsService } from '../../services/payments.service';

/** Límites de Yape y Plin, en céntimos */
const WALLET_MIN = 600;
const WALLET_MAX = 50_000;

const QR_ERRORS: Record<string, string> = {
  expired: 'El código de pago ha expirado',
  cancelled: 'El pago fue cancelado',
};

/** Cobro de un pedido. Se monta al empezar a cobrar, así siempre arranca limpio. */
@Component({
  selector: 'app-payment-checkout',
  imports: [DatePipe, ClientSelectorComponent],
  templateUrl: './payment-checkout.component.html',
})
export class PaymentCheckoutComponent {
  private readonly culqiService = inject(CulqiService);
  private readonly paymentsService = inject(PaymentsService);
  private readonly destroyRef = inject(DestroyRef);

  readonly order = input.required<ContentOrder>();
  readonly paymentRequest = input.required<CreateCulqiOrder>();
  /** QR vigente generado antes para este pedido */
  readonly existingOrder = input<RESTCulqiOrder | null>(null);

  /** QR nuevo o con otro estado */
  readonly qrChange = output<RESTCulqiOrder>();
  readonly cashPaid = output<ContentPayment>();
  readonly closed = output<void>();

  protected readonly clientSelector = viewChild.required(ClientSelectorComponent);

  protected readonly PaymentType = PaymentType;
  protected readonly method = signal(PaymentType.MOBILE_WALLET);
  protected readonly client = signal<Client | null>(null);
  protected readonly isProcessing = signal(false);
  protected readonly errorMessage = signal('');
  protected readonly showCopyToast = signal(false);

  protected readonly qr = linkedSignal(() => this.existingOrder());
  protected readonly qrError = computed(() => QR_ERRORS[this.qr()?.state.toLowerCase() ?? ''] ?? '');
  protected readonly cashPayment = signal<ContentPayment | null>(null);
  /** El cajero descartó el QR vigente para cobrar de otra forma */
  private readonly changingMethod = signal(false);

  protected readonly step = computed<'cash-paid' | 'qr-paid' | 'qr' | 'method'>(() => {
    if (this.cashPayment()) return 'cash-paid';
    const qr = this.qr();
    if (qr?.state.toLowerCase() === 'paid') return 'qr-paid';
    return qr && !this.changingMethod() ? 'qr' : 'method';
  });

  constructor() {
    inject(WebSocketService)
      .culqiEvents$.pipe(takeUntilDestroyed())
      .subscribe((update) => this.onQrUpdate(update));
  }

  private onQrUpdate({ id, state, paid_at, updated_at }: RESTChangeStatusCulqiOrder) {
    const qr = this.qr();
    if (qr?.id !== id) return;
    this.setQr({ ...qr, state, paid_at, updated_at });
  }

  private setQr(qr: RESTCulqiOrder) {
    this.qr.set(qr);
    this.qrChange.emit(qr);
  }

  protected onClientSelected(client: Client) {
    this.client.set(client);
    this.errorMessage.set('');
  }

  protected useAnotherMethod() {
    this.changingMethod.set(true);
    this.method.set(PaymentType.CASH);
  }

  protected async onPay() {
    if (this.isProcessing()) return;
    this.errorMessage.set('');
    if (this.method() === PaymentType.CASH) await this.payWithCash();
    else await this.payWithWallet();
  }

  private async payWithCash() {
    const { id, tableId } = this.order();
    this.isProcessing.set(true);
    try {
      const payment = await firstValueFrom(
        this.paymentsService.createCashPayment({
          orderId: id,
          customerId: this.client()?.id ?? null,
          paymentType: PaymentType.CASH,
          description: `Order ${id} - Mesa ${tableId}`,
        }),
      );
      this.cashPayment.set(payment);
      this.cashPaid.emit(payment);
    } catch (error) {
      this.errorMessage.set(errorMessage(error, 'Error al crear pago en efectivo'));
    } finally {
      this.isProcessing.set(false);
    }
  }

  private async payWithWallet() {
    const client = this.client();
    if (!client?.name || !client.lastname) {
      this.errorMessage.set('Selecciona un cliente para continuar con el pago');
      return;
    }
    if (!client.email || !client.phone) {
      this.errorMessage.set(
        'El cliente seleccionado no tiene email o teléfono registrado. Edítalo antes de continuar.',
      );
      return;
    }

    const request = this.paymentRequest();
    const amount = Math.round(request.amount * 100);
    if (amount < WALLET_MIN) {
      this.errorMessage.set('El monto mínimo para billeteras móviles es S/ 6.00');
      return;
    }
    if (amount > WALLET_MAX) {
      this.errorMessage.set('El monto máximo para billeteras móviles es S/ 500.00');
      return;
    }

    this.isProcessing.set(true);
    try {
      const qr = await firstValueFrom(
        this.culqiService.createCulqiOrder({
          ...request,
          amount,
          clientDetailsRequest: {
            first_name: client.name,
            last_name: client.lastname,
            email: client.email,
            phone_number: client.phone,
          },
          metadata: { customer_id: client.id },
        }),
      );
      this.changingMethod.set(false);
      this.setQr(qr);
    } catch (error) {
      this.errorMessage.set(errorMessage(error, 'No se pudo generar el código de pago'));
    } finally {
      this.isProcessing.set(false);
    }
  }

  protected async copyPaymentCode(code: string) {
    await navigator.clipboard.writeText(code);
    this.showCopyToast.set(true);
    timer(1000)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.showCopyToast.set(false));
  }
}
