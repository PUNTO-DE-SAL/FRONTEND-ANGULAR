import {
  Component,
  inject,
  input,
  output,
  signal,
  viewChild,
  ChangeDetectionStrategy
} from '@angular/core';
import { OrderProductsComponent } from './order-products/order-products.component';
import { OrderSummaryComponent } from './order-summary/order-summary.component';
import {
  ContentOrder,
  RequestOrder,
  UUID,
} from '../../interfaces/order.interface';

import { Table } from '@src/app/tables/interfaces/table.interface';
import { rxResource } from '@angular/core/rxjs-interop';
import { tap } from 'rxjs';
import { ProductService } from '@src/app/products/services/product.service';
import { OrderCartService } from '@src/app/orders/services/order-cart.service';
import { ConfirmModifyModalComponent } from '../confirm-modify-modal/confirm-modify-modal.component';

interface OrderUpdated {
  id: UUID;
  order: RequestOrder;
}

@Component({
  selector: 'app-register-order',
  imports: [OrderProductsComponent, OrderSummaryComponent],
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './register-order.component.html',
})
export class RegisterOrderComponent {
  private productService  = inject(ProductService);
  private cartService     = inject(OrderCartService);

  selectedTable = input.required<Table>();
  modifyStatus  = input<boolean>();
  activeOrder   = input<ContentOrder | null>();

  orderCreated          = output<RequestOrder>();
  orderUpdated          = output<OrderUpdated>();
  closeModal            = output<void>();
  statusModifyModalChange = output<boolean>();

  showCreateConfirmModal = signal<boolean>(false);
  pendingOrderData       = signal<RequestOrder | ContentOrder | null>(null);

  /** Tab activo en móvil */
  activeTab    = signal<'products' | 'summary'>('products');
  /** Expone el conteo del carrito para el badge del tab */
  cartCount    = this.cartService.totalItems;

  orderSummary = viewChild(OrderSummaryComponent);

  productTypeResource = rxResource({
    stream: () => {
      return this.productService
        .fetchProductsType()
        .pipe(tap((productTypes) => productTypes));
    },
  });

  onCreateOrder(orderData: RequestOrder) {
    this.pendingOrderData.set(orderData);
    this.showCreateConfirmModal.set(true);
  }

  onUpdateOrder(id: UUID, order: RequestOrder) {
    this.pendingOrderData.set(order);
    this.showCreateConfirmModal.set(true);
  }

  confirmCreateOrder() {
    const orderData = this.pendingOrderData();
    const activeOrder = this.activeOrder();
    if (orderData) {
      if (activeOrder !== null && activeOrder !== undefined) {
        // Emitir solo RequestOrder (orderData ya tiene el formato correcto)
        this.orderUpdated.emit({
          id: activeOrder.id,
          order: orderData as RequestOrder,
        });
      } else {
        this.orderCreated.emit(orderData as RequestOrder);
      }

      this.orderSummary()?.clearCart();

      this.pendingOrderData.set(null);
      this.showCreateConfirmModal.set(false);
      this.onCloseModal();
    }
  }

  cancelCreateOrder() {
    this.pendingOrderData.set(null);
    this.showCreateConfirmModal.set(false);
  }

  onCloseModal() {
    this.closeModal.emit();
    this.statusModifyModalChange.emit(false);
  }
}
