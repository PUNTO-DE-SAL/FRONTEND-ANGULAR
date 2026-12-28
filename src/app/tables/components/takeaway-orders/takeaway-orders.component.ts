import { DatePipe } from '@angular/common';
import { Component, computed, inject, input, output, signal } from '@angular/core';

import { OrderViewComponent } from '@orders/components/order-view/order-view.component';
import {
  OrderUpdated,
  RegisterOrderComponent,
} from '@orders/components/register-order/register-order.component';
import { ContentOrder, RequestOrder } from '@orders/interfaces/order.interface';
import { CartKey, OrderCartService, TAKEAWAY_CART } from '@orders/services/order-cart.service';
import { StatusBadgeComponent } from '@shared/components/status-badge/status-badge.component';

/** Pedidos para llevar sin cerrar, y el formulario para crear uno. */
@Component({
  selector: 'app-takeaway-orders',
  host: { class: 'block' },
  imports: [DatePipe, StatusBadgeComponent, RegisterOrderComponent, OrderViewComponent],
  templateUrl: './takeaway-orders.component.html',
})
export class TakeawayOrdersComponent {
  private readonly cart = inject(OrderCartService);

  readonly orders = input.required<ContentOrder[]>();

  readonly orderCreated = output<RequestOrder>();
  readonly orderUpdated = output<OrderUpdated>();

  protected readonly isCreating = signal(false);
  protected readonly isModifying = signal(false);
  private readonly selectedId = signal<string | null>(null);
  /** Si otra persona lo cierra, su detalle también se cierra. */
  protected readonly selectedOrder = computed(
    () => this.orders().find(({ id }) => id === this.selectedId()) ?? null,
  );

  protected readonly isSendingNew = computed(() => this.isSending(TAKEAWAY_CART));
  protected readonly hasUnsaved = computed(() => this.cart.pendingTables().has(TAKEAWAY_CART));

  protected isSending(key: CartKey): boolean {
    return this.cart.sendingTables().has(key);
  }

  protected openNew() {
    if (this.isSendingNew()) return;
    this.cart.setCurrentTable(TAKEAWAY_CART);
    this.isCreating.set(true);
  }

  protected open({ id }: ContentOrder) {
    if (this.isSending(id)) return;
    this.cart.setCurrentTable(id);
    this.isModifying.set(false);
    this.selectedId.set(id);
  }

  protected closeOrder() {
    const id = this.selectedId();
    // Al enviarse, el carrito se vacía cuando llega la respuesta
    if (id && this.isModifying() && !this.isSending(id)) this.cart.takeCart(id);
    this.selectedId.set(null);
  }
}
