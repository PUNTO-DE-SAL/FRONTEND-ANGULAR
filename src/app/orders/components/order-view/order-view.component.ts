import { DatePipe, TitleCasePipe } from '@angular/common';
import { Component, computed, inject, input, output, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';

import { PaymentCheckoutComponent } from '@payments/components/payment-checkout/payment-checkout.component';
import { ContentPayment, PaymentType } from '@payments/interfaces/payments.inteface';
import { PaymentsService } from '@payments/services/payments.service';
import { StatusBadgeComponent } from '@shared/components/status-badge/status-badge.component';
import { CreateCulqiOrder, RESTCulqiOrder } from '@shared/interfaces/culqi.interface';
import { OrderSyncService } from '@shared/services/order-sync.service';
import { valueOr } from '@shared/utils/resource.utils';
import { ContentOrder, OrderStatus, UUID } from '../../interfaces/order.interface';
import { splitIgv } from '../../utils/order-pricing';
import { ConfirmModifyModalComponent } from '../confirm-modify-modal/confirm-modify-modal.component';
import { ConfirmStatusModalComponent } from '../confirm-status-modal/confirm-status-modal.component';

interface StatusChange {
  orderId: UUID;
  newStatus: OrderStatus;
}

const QR_LIFETIME_MS = 10 * 60 * 1000;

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
  templateUrl: './order-view.component.html',
})
export class OrderViewComponent {
  private readonly paymentsService = inject(PaymentsService);
  private readonly orderSync = inject(OrderSyncService);
  private readonly router = inject(Router);

  readonly activeOrder = input.required<ContentOrder>();
  readonly isAtm = input.required<boolean>();
  readonly textConfirm = input.required<string>();
  readonly changeStatusQuery = input.required<OrderStatus>();

  readonly statusChange = output<StatusChange>();
  readonly modify = output<void>();
  readonly closeModal = output<void>();

  protected readonly orderStatus = OrderStatus;

  protected readonly showConfirmModal = signal(false);
  protected readonly showConfirmModifyModal = signal(false);
  /** Datos del cobro abierto, o `null` si no se está cobrando */
  protected readonly paymentRequest = signal<CreateCulqiOrder | null>(null);
  /** QR de Culqi vigente de este pedido */
  protected readonly culqiOrder = signal<RESTCulqiOrder | null>(null);

  protected readonly canProcessPayment = computed(() => {
    const status = this.activeOrder().orderStatus;
    return status === OrderStatus.READY || status === OrderStatus.COMPLETED;
  });

  /** Pago ya registrado del pedido, si lo tiene */
  protected readonly existingPayment = rxResource({
    params: () => {
      const { id, orderStatus } = this.activeOrder();
      return orderStatus === OrderStatus.PAID || this.canProcessPayment() ? id : undefined;
    },
    stream: ({ params: orderId }) => this.paymentsService.getPaymentByOrderId(orderId),
  });
  private readonly payment = computed(() =>
    valueOr<ContentPayment | null>(this.existingPayment, null),
  );

  /** Un cobro pendiente o vencido no cuenta como pago: se puede reintentar. */
  protected readonly isPaid = computed(
    () => this.activeOrder().paid || this.payment()?.state === 'paid',
  );

  /** Los precios incluyen IGV: el total del pedido no cambia, solo se desglosa. */
  protected readonly total = computed(() => this.activeOrder().totalPrice ?? 0);
  protected readonly breakdown = computed(() => splitIgv(this.total()));

  protected confirmModify() {
    this.showConfirmModifyModal.set(false);
    this.modify.emit();
  }

  protected confirmStatusChange(newStatus: OrderStatus) {
    this.statusChange.emit({ orderId: this.activeOrder().id, newStatus });
    this.closeModal.emit();
  }

  protected openPayment() {
    const { id, tableId } = this.activeOrder();
    this.culqiOrder.set(this.pendingQr());
    this.paymentRequest.set({
      amount: this.total(),
      description: `Orden ${id} - Mesa ${tableId}`,
      orderNumber: id,
      confirm: true,
      currencyIsoCode: 'PEN',
      expirationDate: Math.floor((Date.now() + QR_LIFETIME_MS) / 1000).toString(),
      clientDetailsRequest: { first_name: '', last_name: '', email: '', phone_number: '' },
      metadata: { customer_id: 0 },
    });
  }

  /** QR de Culqi que todavía se puede pagar por el total actual del pedido. */
  private pendingQr(): RESTCulqiOrder | null {
    const payment = this.payment();
    if (
      payment?.paymentType !== PaymentType.MOBILE_WALLET ||
      payment.state !== 'pending' ||
      payment.amount !== Math.round(this.total() * 100) ||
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

  protected viewExistingPayment() {
    this.closeModal.emit();
    this.router.navigate(['/payments']);
  }

  protected onQrChange(culqiOrder: RESTCulqiOrder) {
    this.culqiOrder.set(culqiOrder);
    this.existingPayment.reload();
    // El backend ya marcó el pedido como pagado: solo hay que refrescar la vista
    if (culqiOrder.state === 'paid') this.orderSync.notifyStatusChange(this.activeOrder().id);
  }

  protected onCashPaid(payment: ContentPayment) {
    this.existingPayment.set(payment);
    this.orderSync.notifyStatusChange(this.activeOrder().id);
  }
}
