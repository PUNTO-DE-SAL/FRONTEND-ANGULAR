import { DatePipe, TitleCasePipe } from '@angular/common';
import { Component, computed, inject, input, output, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { firstValueFrom, Observable } from 'rxjs';

import { AuthService } from '@auth/services/auth.service';
import { PaymentCheckoutComponent } from '@payments/components/payment-checkout/payment-checkout.component';
import { ContentPayment, PaymentType } from '@payments/interfaces/payments.inteface';
import { PaymentsService } from '@payments/services/payments.service';
import { CULQI_ENABLED } from '@payments/utils/payment-labels';
import { StatusBadgeComponent } from '@shared/components/status-badge/status-badge.component';
import { CreateCulqiOrder, RESTCulqiOrder } from '@shared/interfaces/culqi.interface';
import { NotificationService } from '@shared/services/notification.service';
import { OrderSyncService } from '@shared/services/order-sync.service';
import { errorMessage } from '@shared/utils/http-error.utils';
import { valueOr } from '@shared/utils/resource.utils';
import { ContentOrder, OPEN_STATUSES, OrderStatus } from '../../interfaces/order.interface';
import { OrderTotalComponent } from '../order-total/order-total.component';
import { OrderService } from '../../services/order.service';
import { CancelOrderModalComponent } from '../cancel-order-modal/cancel-order-modal.component';
import { ConfirmModifyModalComponent } from '../confirm-modify-modal/confirm-modify-modal.component';
import { orderPlace, OrderPlacePipe } from '@orders/utils/order-place.pipe';

const QR_LIFETIME_MS = 10 * 60 * 1000;

@Component({
  selector: 'app-order-view',
  imports: [
    OrderPlacePipe, OrderTotalComponent,
    TitleCasePipe,
    DatePipe,
    ConfirmModifyModalComponent,
    CancelOrderModalComponent,
    PaymentCheckoutComponent,
    StatusBadgeComponent,
  ],
  templateUrl: './order-view.component.html',
})
export class OrderViewComponent {
  private readonly paymentsService = inject(PaymentsService);
  private readonly orderService = inject(OrderService);
  private readonly orderSync = inject(OrderSyncService);
  private readonly notifications = inject(NotificationService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly activeOrder = input.required<ContentOrder>();
  /** Vista de caja: se cobra. Si no, es la de mesas: se modifica. */
  readonly isAtm = input.required<boolean>();

  readonly modify = output<void>();
  readonly closeModal = output<void>();

  protected readonly orderStatus = OrderStatus;

  protected readonly showCancelModal = signal(false);
  protected readonly isSaving = signal(false);
  protected readonly showConfirmModifyModal = signal(false);
  /** Datos del cobro abierto, o `null` si no se está cobrando */
  protected readonly paymentRequest = signal<CreateCulqiOrder | null>(null);
  /** QR de Culqi vigente de este pedido */
  protected readonly culqiOrder = signal<RESTCulqiOrder | null>(null);

  private readonly status = computed(() => this.activeOrder().orderStatus);
  protected readonly isCashier = computed(() => this.auth.hasRole('CAJERO', 'GERENTE'));
  protected readonly isOpen = computed(() => OPEN_STATUSES.includes(this.status()));
  protected readonly inKitchen = computed(
    () => this.status() === OrderStatus.PENDING || this.status() === OrderStatus.PREPARING,
  );
  protected readonly canDeliver = computed(
    () =>
      this.status() === OrderStatus.READY && this.auth.hasRole('MESERO', 'CAJERO', 'GERENTE'),
  );
  protected readonly canProcessPayment = computed(
    () => this.status() === OrderStatus.DELIVERED && this.isCashier(),
  );

  /** Pago ya registrado del pedido, si lo tiene */
  protected readonly existingPayment = rxResource({
    params: () => {
      return this.canProcessPayment() ? this.activeOrder().id : undefined;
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

  protected readonly total = computed(() => this.activeOrder().totalPrice ?? 0);
  protected readonly linesTotal = computed(() =>
    this.activeOrder().productOrders.reduce((sum, { subtotal }) => sum + subtotal, 0),
  );

  protected confirmModify() {
    this.showConfirmModifyModal.set(false);
    this.modify.emit();
  }

  protected deliver() {
    return this.save(
      this.orderService.updateOrderStatus(this.activeOrder().id, OrderStatus.DELIVERED),
    );
  }

  protected async cancelOrder(reason: string) {
    if (await this.save(this.orderService.cancelOrder(this.activeOrder().id, reason))) {
      this.closeModal.emit();
    }
  }

  private async save(request: Observable<unknown>): Promise<boolean> {
    if (this.isSaving()) return false;
    this.isSaving.set(true);
    try {
      await firstValueFrom(request);
      return true;
    } catch (error) {
      this.notifications.showError(
        'Error en el pedido',
        errorMessage(error, 'No se pudo actualizar el pedido'),
      );
      return false;
    } finally {
      this.isSaving.set(false);
      // También tras un error: otra persona pudo cambiar el pedido
      this.orderSync.notifyStatusChange(this.activeOrder().id);
    }
  }

  protected openPayment() {
    const { id } = this.activeOrder();
    this.culqiOrder.set(this.pendingQr());
    this.paymentRequest.set({
      amount: this.total(),
      description: `Orden ${id} - ${orderPlace(this.activeOrder())}`,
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
      !CULQI_ENABLED ||
      payment?.paymentType !== PaymentType.MOBILE_WALLET ||
      payment.state !== 'pending' ||
      payment.amount !== Math.round(this.total() * 100) ||
      new Date(payment.expirationDate).getTime() <= Date.now()
    ) {
      return null;
    }
    try {
      return { ...JSON.parse(payment.rawResponse ?? ''), order_number: this.activeOrder().id };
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

  protected onManualPaid(payment: ContentPayment) {
    this.existingPayment.set(payment);
    this.orderSync.notifyStatusChange(this.activeOrder().id);
  }
}
