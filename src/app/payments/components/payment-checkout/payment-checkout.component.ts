import {
  Component,
  effect,
  inject,
  input,
  output,
  signal,
  viewChild,
  ChangeDetectionStrategy
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { CulqiService } from '@shared/services/culqi.service';
import { ClientSelectorComponent } from '@src/app/clients/components/client-selector/client-selector.component';
import { Client } from '@src/app/clients/interfaces/client.interface';
import { filter, Subscription } from 'rxjs';
import {
  CreateCulqiOrder,
  RESTCulqiOrder,
  RESTChangeStatusCulqiOrder,
  ClientDetailsRequest,
} from '@src/app/shared/interfaces/culqi.interface';
import { WebSocketService } from '@src/app/shared/services/websocket.service';
import {
  ContentPayment,
  PaymentType,
} from '../../interfaces/payments.inteface';
import { ContentOrder } from '@src/app/orders/interfaces/order.interface';
import { PaymentsService } from '../../services/payments.service';

@Component({
  selector: 'app-payment-checkout',
  imports: [CommonModule, ClientSelectorComponent],
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './payment-checkout.component.html',
})
export class PaymentCheckoutComponent {
  private culqiService = inject(CulqiService);
  private websocketService = inject(WebSocketService);
  private paymentService = inject(PaymentsService);
  private wsSubscription?: Subscription;

  order = input.required<ContentOrder>();
  isOpen = input.required<boolean>();
  paymentRequest = input.required<CreateCulqiOrder>();
  existingOrder = input<RESTCulqiOrder | null>(null);

  paymentSuccess = output<RESTCulqiOrder>();
  cashPaid = output<ContentPayment>();
  paymentError = output<any>();
  cancel = output<void>();

  clientSelector = viewChild<ClientSelectorComponent>('clientSelector');

  isProcessing = signal<boolean>(false);
  errorMessage = signal<string>('');
  selectedPaymentMethod = signal<string>('mobile_wallet');
  selectedClient = signal<Client | null>(null);

  qrResponse = signal<RESTCulqiOrder | null>(null);
  showQrModal = signal<boolean>(false);
  showCopyToast = signal<boolean>(false);

  paymentStatus = signal<string>('pending');
  isListeningForPayment = signal<boolean>(false);
  showPaymentSuccessModal = signal<boolean>(false);

  /** El cajero descartó el QR vigente para cobrar de otra forma */
  changingMethod = signal<boolean>(false);

  showCashPaymentModal = signal<boolean>(false);
  cashPaymentData = signal<ContentPayment | null>(null);

  constructor() {
    effect(() => {
      const isOpen = this.isOpen();
      const existingOrder = this.existingOrder();

      if (isOpen && existingOrder && !this.changingMethod()) {
        this.qrResponse.set(existingOrder);
        this.showQrModal.set(true);

        this.paymentStatus.set(existingOrder.state || 'pending');
        this.subscribeToOrderUpdates(existingOrder.id);
        return;
      }

      if (!isOpen) {
        this.showQrModal.set(false);
        this.showPaymentSuccessModal.set(false);
        this.showCashPaymentModal.set(false);
        this.qrResponse.set(null);
        this.cashPaymentData.set(null);
        this.isListeningForPayment.set(false);
        this.changingMethod.set(false);
        this.errorMessage.set('');

        if (this.wsSubscription) {
          this.wsSubscription.unsubscribe();
          this.wsSubscription = undefined;
        }
      }
    });
  }

  private subscribeToOrderUpdates(culqiOrderId: string) {
    if (this.wsSubscription) {
      this.wsSubscription.unsubscribe();
    }

    this.isListeningForPayment.set(true);

    this.wsSubscription = this.websocketService.culqiEvents$
      .pipe(
        filter(
          (update): update is RESTChangeStatusCulqiOrder =>
            !!update && update.id === culqiOrderId,
        ),
      )
      .subscribe({
        next: (update) => {
          this.handlePaymentUpdate(update);
        },
        error: (error) => {
          console.error('WebSocket subscription error:', error);
          this.isListeningForPayment.set(false);
        },
      });
  }

  private handlePaymentUpdate(update: RESTChangeStatusCulqiOrder) {
    const status = update.state;
    this.paymentStatus.set(status);

    switch (status.toLowerCase()) {
      case 'paid':
        this.onPaymentConfirmed(update);
        break;

      case 'expired':
        this.errorMessage.set('El código de pago ha expirado');
        break;

      case 'cancelled':
        this.errorMessage.set('El pago fue cancelado');
        break;
    }
  }

  private onPaymentConfirmed(update: RESTChangeStatusCulqiOrder) {
    const currentOrder = this.qrResponse();

    if (currentOrder) {
      const updatedOrder: RESTCulqiOrder = {
        ...currentOrder,
        state: update.state,
        paid_at: update.paid_at,
        updated_at: update.updated_at,
      };

      this.qrResponse.set(updatedOrder);
      this.paymentSuccess.emit(updatedOrder);
      this.isListeningForPayment.set(false);
      this.showPaymentSuccessModal.set(true);
    }
  }

  closePaymentSuccessModal() {
    this.showPaymentSuccessModal.set(false);
    this.closeQrModal();
  }

  onClientSelectorCancel() {}

  onSelectPaymentMethod(method: any) {
    this.selectedPaymentMethod.set(method);
  }

  onOpenClientSelector() {
    this.clientSelector()?.open();
  }

  onClientSelected(client: Client) {
    this.selectedClient.set(client);
    this.errorMessage.set('');
  }

  getCustomerInfo(): ClientDetailsRequest {
    const client = this.selectedClient();
    if (!client) {
      return this.paymentRequest().clientDetailsRequest;
    }

    return {
      first_name: client.name,
      last_name: client.lastname,
      phone_number: client.phone,
      email: client.email,
    };
  }

  onPayWithCash() {
    const order = this.order();

    this.isProcessing.set(true);
    this.errorMessage.set('');
    this.paymentService
      .createCashPayment({
        orderId: order.id,
        customerId: this.selectedClient()?.id ?? null,
        paymentType: PaymentType.CASH,
        description: `Order ${order.id} - Mesa ${order.tableId}`,
      })
      .subscribe({
        next: (payment) => {
          this.isProcessing.set(false);
          this.cashPaymentData.set(payment);
          this.showCashPaymentModal.set(true);
          this.cashPaid.emit(payment);
        },
        error: (error) => {
          console.error('Error al crear pago:', error);
          this.isProcessing.set(false);
          this.errorMessage.set(
            error?.error?.message ?? 'Error al crear pago en efectivo',
          );
          this.paymentError.emit(error);
        },
      });
  }

  onPayWithWallet() {
    const request = this.paymentRequest();
    const customerInfo = this.getCustomerInfo();
    const client = this.selectedClient();

    if (!client || !customerInfo?.first_name || !customerInfo?.last_name) {
      this.errorMessage.set('Selecciona un cliente para continuar con el pago');
      return;
    }

    if (!customerInfo.email || !customerInfo.phone_number) {
      this.errorMessage.set(
        'El cliente seleccionado no tiene email o teléfono registrado. Edítalo antes de continuar.',
      );
      return;
    }

    const amountInCents = Math.round(request.amount * 100);

    if (amountInCents < 600) {
      this.errorMessage.set(
        'El monto mínimo para billeteras móviles es S/ 6.00',
      );
      return;
    }

    if (amountInCents > 50000) {
      this.errorMessage.set(
        'El monto máximo para billeteras móviles es S/ 500.00',
      );
      return;
    }

    this.isProcessing.set(true);
    this.onProcessPaymentWallet(request, customerInfo, amountInCents);
    this.errorMessage.set('');
  }

  onProcessPaymentWallet(
    request: CreateCulqiOrder,
    customerInfo: ClientDetailsRequest,
    amountInCents: number,
  ) {
    const orderRequest = {
      ...request,
      clientDetailsRequest: customerInfo,
      amount: amountInCents,
      metadata: {
        customer_id: this.selectedClient()?.id || 0,
      },
    };

    this.culqiService.createCulqiOrder(orderRequest).subscribe({
      next: (response) => {
        this.changingMethod.set(false);
        this.isProcessing.set(false);
        this.qrResponse.set(response);
        this.showQrModal.set(true);
        this.subscribeToOrderUpdates(response.id);
        this.paymentSuccess.emit(response);
      },
      error: (error) => {
        console.error('Error al crear orden:', error);
        this.isProcessing.set(false);
        this.errorMessage.set(error?.message || 'Error al crear orden de pago');
        this.paymentError.emit(error);
      },
    });
  }

  closeQrModal() {
    this.showQrModal.set(false);
    this.qrResponse.set(null);
    this.isListeningForPayment.set(false);

    if (this.wsSubscription) {
      this.wsSubscription.unsubscribe();
      this.wsSubscription = undefined;
    }

    this.cancel.emit();
  }

  closeCashPaymentModal() {
    this.showCashPaymentModal.set(false);
    this.cashPaymentData.set(null);
    this.cancel.emit();
  }

  useAnotherMethod() {
    this.changingMethod.set(true);
    this.showQrModal.set(false);
    this.selectedPaymentMethod.set('cash');
  }

  copyPaymentCode() {
    const code = this.qrResponse()?.payment_code;
    if (code) {
      navigator.clipboard.writeText(code);
      this.showCopyToast.set(true);
      setTimeout(() => {
        this.showCopyToast.set(false);
      }, 1000);
    }
  }

  onPay() {
    const method = this.selectedPaymentMethod();
    if (method === 'mobile_wallet') {
      this.onPayWithWallet();
    } else {
      this.onPayWithCash();
    }
  }

  onCancel() {
    this.showQrModal.set(false);
    this.cancel.emit();
  }

  formatAmount(amountInCents: number): string {
    const amountInSoles = amountInCents / 100;
    return amountInSoles.toFixed(2);
  }

  getClientFullName(): string {
    const client = this.selectedClient();
    if (!client) return '';
    return `${client.name} ${client.lastname}`;
  }
}
