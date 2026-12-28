import { Component, inject, input, output, signal } from '@angular/core';

import { ConnectionBannerComponent } from '@shared/components/connection-banner/connection-banner.component';
import { Table } from '@src/app/tables/interfaces/table.interface';
import { ContentOrder, RequestOrder, UUID } from '../../interfaces/order.interface';
import { OrderCartService } from '../../services/order-cart.service';
import { OrderProductsComponent } from './order-products/order-products.component';
import { OrderSummaryComponent } from './order-summary/order-summary.component';

export interface OrderUpdated {
  id: UUID;
  order: RequestOrder;
}

@Component({
  selector: 'app-register-order',
  imports: [ConnectionBannerComponent, OrderProductsComponent, OrderSummaryComponent],
  templateUrl: './register-order.component.html',
})
export class RegisterOrderComponent {
  /** `null`: pedido para llevar. */
  readonly selectedTable = input.required<Table | null>();
  readonly activeOrder = input<ContentOrder | null>(null);

  readonly orderCreated = output<RequestOrder>();
  readonly orderUpdated = output<OrderUpdated>();
  readonly closeModal = output<void>();

  /** Pedido a la espera de confirmación */
  protected readonly pendingOrder = signal<RequestOrder | null>(null);

  /** Tab activo en móvil */
  protected readonly activeTab = signal<'products' | 'summary'>('products');
  protected readonly cartCount = inject(OrderCartService).totalItems;

  protected confirm(order: RequestOrder) {
    const id = this.activeOrder()?.id;
    if (id) this.orderUpdated.emit({ id, order });
    else this.orderCreated.emit(order);
    this.closeModal.emit();
  }
}
