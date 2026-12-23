import { Component, effect, inject, input, output, signal, ChangeDetectionStrategy } from '@angular/core';
import {
  ContentOrder,
  OrderStatus,
  UUID,
} from '../../interfaces/order.interface';
import {
  ORDER_STATUS_BG_CLASS,
  ORDER_STATUS_LABELS,
} from '@src/app/shared/utils/order-status.utils';
import { DatePipe, TitleCasePipe } from '@angular/common';
import { Router } from '@angular/router';
import { Table } from '@src/app/tables/interfaces/table.interface';
import {
  CreateCulqiOrder,
  RESTCulqiOrder,
} from '@src/app/shared/interfaces/culqi.interface';
import { OrderSyncService } from '@src/app/shared/services/order-sync.service';
import { PaymentsService } from '@src/app/payments/services/payments.service';
import { ContentPayment, PaymentType } from '@src/app/payments/interfaces/payments.inteface';
import { splitIgv } from '../../utils/order-pricing';
import { ConfirmModifyModalComponent } from '../confirm-modify-modal/confirm-modify-modal.component';
import { ConfirmStatusModalComponent } from '../confirm-status-modal/confirm-status-modal.component';
import { PaymentCheckoutComponent } from '@src/app/payments/components/payment-checkout/payment-checkout.component';
import { StatusBadgeComponent } from '@src/app/shared/components/status-badge/status-badge.component';

interface PaymentSuccessData {
  orderId: UUID;
  chargeId: string;
}

interface StatusChange {
  orderId: UUID;
  newStatus: OrderStatus;
}

@Component({
  selector: 'app-order-view',
  imports: [
    TitleCasePipe,
    DatePipe,
    ConfirmModifyModalComponent,
    ConfirmStatusModalComponent,
    PaymentCheckoutComponent,
    StatusBadgeComponent,
  ],
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './order-view.component.html',
})
export class OrderViewComponent {
  private paymentsService = inject(PaymentsService);
  private orderSync       = inject(OrderSyncService);
  private router          = inject(Router);

  selectedTable    = input<Table | null>();
  activeOrder      = input.required<ContentOrder>();
  isAtm            = input.required<boolean>();
  textConfirm      = input.required<string>();
  changeStatusQuery = input.required<OrderStatus>();

  statusChange             = output<StatusChange>();
  statusModifyModalChange  = output<boolean>();
  closeModal               = output<void>();
  paymentSuccess           = output<PaymentSuccessData>();

  readonly orderStatus = OrderStatus;

  showConfirmModal       = signal<boolean>(false);
  showConfirmModifyModal = signal<boolean>(false);
  showPaymentModal       = signal<boolean>(false);

  culqiOrder   = signal<RESTCulqiOrder | null>(null);
  existingPayment = signal<ContentPayment | null>(null);
  checkingPayment = signal<boolean>(false);

  paymentData = signal<CreateCulqiOrder>({
    amount:          0,
    description:     '',
    orderNumber:     '',
    confirm:         true,
    currencyIsoCode: 'PEN',
    expirationDate:  '',
    clientDetailsRequest: { first_name: '', last_name: '', email: '', phone_number: '' },
    metadata: { customer_id: 0 },
  });

  constructor() {
    // Al cambiar la orden activa, buscar si ya tiene un pago registrado
    effect(() => {
      const order = this.activeOrder();
      if (!order?.id) return;
      this.existingPayment.set(null);

      // Si ya está PAID, seguro tiene pago — lo buscamos para mostrar enlace
      if (order.orderStatus === OrderStatus.PAID || this.canProcessPayment()) {
        this.checkingPayment.set(true);
        this.paymentsService.getPaymentByOrderId(order.id).subscribe({
          next: (payment) => {
            this.existingPayment.set(payment);
            this.checkingPayment.set(false);
          },
          error: () => this.checkingPayment.set(false),
        });
      }
    });
  }

  // ── Acciones ──────────────────────────────────────────────────────

  onStatusConfirmModifyModalChange() { this.showConfirmModifyModal.set(true); }
  cancelConfirmModifyModalChange()   { this.showConfirmModifyModal.set(false); }
  onStatusChange()                   { this.showConfirmModal.set(true); }
  cancelStatusChange()               { this.showConfirmModal.set(false); }

  confirmStatusModifyModalChange(status: boolean) {
    this.showConfirmModifyModal.set(false);
    this.statusModifyModalChange.emit(status);
  }

  confirmStatusChange(status: OrderStatus) {
    const orderId = this.activeOrder()?.id;
    if (orderId) {
      this.statusChange.emit({ orderId, newStatus: status });
      this.showConfirmModal.set(false);
      this.closeModal.emit();
    }
  }

  onCloseModal() { this.closeModal.emit(); }

  openPayment() {
    const order = this.activeOrder();
    this.culqiOrder.set(this.pendingQr());

    const expirationInSeconds = Math.floor((Date.now() + 10 * 60 * 1000) / 1000);
    this.paymentData.set({
      amount:          this.calcTotal(),
      description:     `Orden ${order.id} - Mesa ${order.tableId}`,
      orderNumber:     order.id.toString(),
      confirm:         true,
      currencyIsoCode: 'PEN',
      expirationDate:  expirationInSeconds.toString(),
      clientDetailsRequest: { first_name: '', last_name: '', email: '', phone_number: '' },
      metadata: { customer_id: 0 },
    });
    this.showPaymentModal.set(true);
  }

  /** QR de Culqi que todavía se puede pagar por el total actual del pedido. */
  private pendingQr(): RESTCulqiOrder | null {
    const payment = this.existingPayment();
    if (
      payment?.paymentType !== PaymentType.MOBILE_WALLET ||
      payment.state !== 'pending' ||
      payment.amount !== Math.round(this.calcTotal() * 100) ||
      new Date(payment.expirationDate).getTime() <= Date.now()
    ) {
      return null;
    }
    try {
      return { ...JSON.parse(payment.rawResponse), order_number: this.activeOrder().id };
    } catch {
      return null;
    }
  }

  /** Navega a la página de pagos (filtra por el ID del pago existente) */
  viewExistingPayment() {
    this.closeModal.emit();
    this.router.navigate(['/payments']);
  }

  onPaymentSuccess(culqiOrder: RESTCulqiOrder) {
    const orderId = this.activeOrder().id;
    this.culqiOrder.set(culqiOrder);
    this.paymentSuccess.emit({ orderId, chargeId: culqiOrder.id });
    // Recargar el pago existente después de procesar
    this.paymentsService.getPaymentByOrderId(orderId).subscribe(
      (payment) => this.existingPayment.set(payment)
    );
    // El backend ya marcó el pedido como pagado: solo hay que refrescar la vista
    if (culqiOrder.state === 'paid') this.orderSync.notifyStatusChange(orderId);
  }

  onCashPaid(payment: ContentPayment) {
    this.existingPayment.set(payment);
    this.orderSync.notifyStatusChange(this.activeOrder().id);
  }

  onPaymentError(error: any) { console.error('Error en el pago:', error); }
  onPaymentCancel()          { this.showPaymentModal.set(false); }

  // ── Cálculos ──────────────────────────────────────────────────────

  // Los precios incluyen IGV: el total del pedido no cambia, solo se desglosa

  calcSubtotal(): number { return splitIgv(this.calcTotal()).subtotal; }

  calcTax(): number { return splitIgv(this.calcTotal()).igv; }

  calcTotal(): number { return this.activeOrder()?.totalPrice ?? 0; }

  /** Un cobro pendiente o vencido no cuenta como pago: se puede reintentar. */
  isPaid(): boolean {
    return this.activeOrder().paid || this.existingPayment()?.state === 'paid';
  }

  canProcessPayment(): boolean {
    const status = this.activeOrder().orderStatus;
    return status === OrderStatus.READY || status === OrderStatus.COMPLETED;
  }

  getOrderAmPm(order: ContentOrder): string {
    if (!order?.createdAt) return '';
    return new Date(order.createdAt).getHours() >= 12 ? 'PM' : 'AM';
  }

  getColorOrderInTableStatus(order: ContentOrder): string {
    return ORDER_STATUS_BG_CLASS[order.orderStatus] ?? '';
  }

  getOrderStatusText(order: ContentOrder): string {
    return ORDER_STATUS_LABELS[order.orderStatus] ?? '';
  }
}
