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
import { rxResource, takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { firstValueFrom, timer } from 'rxjs';

import { ClientSelectorComponent } from '@clients/components/client-selector/client-selector.component';
import { Client } from '@clients/interfaces/client.interface';
import { Voucher } from '@vouchers/interfaces/voucher.interface';
import { BillingSettingsService } from '@vouchers/services/billing-settings.service';
import { isActive, voucherNumber, voucherTypeLabel } from '@vouchers/utils/voucher-labels';
import { CreateVoucherModalComponent } from '../create-voucher-modal/create-voucher-modal.component';
import { ContentOrder } from '@orders/interfaces/order.interface';
import {
  CreateCulqiOrder,
  RESTChangeStatusCulqiOrder,
  RESTCulqiOrder,
} from '@shared/interfaces/culqi.interface';
import { CulqiService } from '@shared/services/culqi.service';
import { LoadErrorComponent } from '@shared/components/load-error/load-error.component';
import { OrderSyncService } from '@shared/services/order-sync.service';
import { WebSocketService } from '@shared/services/websocket.service';
import { errorMessage, UnconfirmedWriteError } from '@shared/utils/http-error.utils';
import { valueOr } from '@shared/utils/resource.utils';
import { ContentPayment, DirectWallet, PaymentType, WalletQr } from '../../interfaces/payments.inteface';
import { PaymentsService } from '../../services/payments.service';
import { CULQI_ENABLED, PAYMENT_TYPE_LABELS } from '../../utils/payment-labels';
import { orderPlace, OrderPlacePipe } from '@orders/utils/order-place.pipe';
import { ShiftService } from '@shifts/services/shift.service';

/** Límites de Culqi para Yape y Plin, en céntimos */
const WALLET_MIN = 600;
const WALLET_MAX = 50_000;

const QR_ERRORS: Record<string, string> = {
  expired: 'El código de pago ha expirado',
  cancelled: 'El pago fue cancelado',
};

/** Cobro de un pedido. Se monta al empezar a cobrar, así siempre arranca limpio. */
@Component({
  selector: 'app-payment-checkout',
  imports: [OrderPlacePipe, RouterLink, DatePipe, ClientSelectorComponent, LoadErrorComponent, CreateVoucherModalComponent],
  templateUrl: './payment-checkout.component.html',
})
export class PaymentCheckoutComponent {
  private readonly culqiService = inject(CulqiService);
  private readonly paymentsService = inject(PaymentsService);
  private readonly billingSettings = inject(BillingSettingsService);
  private readonly shiftService = inject(ShiftService);
  private readonly orderSync = inject(OrderSyncService);
  private readonly destroyRef = inject(DestroyRef);

  readonly order = input.required<ContentOrder>();
  readonly paymentRequest = input.required<CreateCulqiOrder>();
  /** QR vigente generado antes para este pedido */
  readonly existingOrder = input<RESTCulqiOrder | null>(null);

  /** QR nuevo o con otro estado */
  readonly qrChange = output<RESTCulqiOrder>();
  /** Cobro en efectivo o por Yape o Plin directo ya registrado */
  readonly manualPaid = output<ContentPayment>();
  readonly closed = output<void>();

  protected readonly clientSelector = viewChild.required(ClientSelectorComponent);

  protected readonly PaymentType = PaymentType;
  protected readonly methods = [
    { type: PaymentType.YAPE, logo: '/assets/images/yape-app-logo.webp' },
    { type: PaymentType.PLIN, logo: '/assets/images/plin-logo.webp' },
    { type: PaymentType.MOBILE_WALLET, icon: 'fa-solid fa-qrcode' },
    { type: PaymentType.CASH, icon: 'fa-solid fa-cash-register' },
  ]
    .filter(({ type }) => CULQI_ENABLED || type !== PaymentType.MOBILE_WALLET)
    .map((method) => ({ ...method, label: PAYMENT_TYPE_LABELS[method.type] }));
  protected readonly method = signal(PaymentType.YAPE);
  protected readonly methodLabel = computed(() => PAYMENT_TYPE_LABELS[this.method()]);
  private readonly shiftResource = rxResource({
    params: () => this.method() === PaymentType.CASH || undefined,
    stream: () => this.shiftService.getCurrentShift(),
  });
  /** El efectivo entra a un turno: sin uno abierto no se puede cobrar así. */
  protected readonly withoutShift = computed(
    () =>
      this.method() === PaymentType.CASH &&
      this.shiftResource.hasValue() &&
      !this.shiftResource.value(),
  );
  protected readonly client = signal<Client | null>(null);
  protected readonly isProcessing = signal(false);
  protected readonly errorMessage = signal('');
  protected readonly showCopyToast = signal(false);

  protected readonly qr = linkedSignal(() => this.existingOrder());
  protected readonly qrError = computed(() => QR_ERRORS[this.qr()?.state.toLowerCase() ?? ''] ?? '');
  protected readonly manualPayment = signal<ContentPayment | null>(null);
  /** Con la facturación apagada no se ofrece emitir */
  protected readonly billing = computed(() => {
    const settings = this.billingSettings.settings();
    return settings?.enabled ? settings : null;
  });
  protected readonly issuingVoucher = signal(false);
  protected readonly voucher = signal<Voucher | null>(null);
  protected readonly voucherName = computed(() => {
    const voucher = this.voucher();
    return voucher ? `${voucherTypeLabel(voucher)} ${voucherNumber(voucher)}` : '';
  });
  protected readonly canIssue = computed(() => {
    const voucher = this.voucher();
    return !!this.billing() && (!voucher || !isActive(voucher));
  });
  protected readonly manualLabel = computed(
    () => PAYMENT_TYPE_LABELS[this.manualPayment()?.paymentType ?? PaymentType.CASH],
  );
  /** App cuyo QR propio se muestra, a la espera de que el cajero confirme */
  protected readonly directWallet = signal<DirectWallet | null>(null);
  /** QR propio del negocio en esa app */
  protected readonly walletQrResource = rxResource({
    params: () => this.directWallet() ?? undefined,
    stream: ({ params: type }) => this.paymentsService.getWalletQr(type),
  });
  protected readonly walletQr = computed(
    () => valueOr<WalletQr>(this.walletQrResource, { image: null }).image,
  );
  /** El cajero descartó el QR vigente para cobrar de otra forma */
  private readonly changingMethod = signal(false);

  protected readonly step = computed<'manual-paid' | 'qr-paid' | 'direct' | 'qr' | 'method'>(() => {
    if (this.manualPayment()) return 'manual-paid';
    const qr = this.qr();
    if (qr?.state.toLowerCase() === 'paid') return 'qr-paid';
    if (this.directWallet()) return 'direct';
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
    const method = this.method();
    switch (method) {
      case PaymentType.CASH:
        return this.registerPayment(PaymentType.CASH);
      case PaymentType.YAPE:
      case PaymentType.PLIN:
        return this.directWallet.set(method);
      case PaymentType.MOBILE_WALLET:
        return this.payWithCulqi();
    }
  }

  protected async confirmDirect() {
    const type = this.directWallet();
    if (!type || this.isProcessing()) return;
    this.errorMessage.set('');
    await this.registerPayment(type);
  }

  protected cancelDirect() {
    this.directWallet.set(null);
    this.errorMessage.set('');
  }

  private async registerPayment(paymentType: PaymentType.CASH | DirectWallet) {
    const { id } = this.order();
    this.isProcessing.set(true);
    try {
      const payment = await firstValueFrom(
        this.paymentsService.createManualPayment({
          orderId: id,
          customerId: this.client()?.id ?? null,
          paymentType,
          description: `Order ${id} - ${orderPlace(this.order())}`,
        }),
      );
      this.manualPayment.set(payment);
      this.manualPaid.emit(payment);
    } catch (error) {
      this.errorMessage.set(errorMessage(error, 'No se pudo registrar el pago'));
      // Pudo quedar registrado: al recargar, el pedido saldrá pagado
      if (error instanceof UnconfirmedWriteError) this.orderSync.notifyStatusChange(id);
    } finally {
      this.isProcessing.set(false);
    }
  }

  private async payWithCulqi() {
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
