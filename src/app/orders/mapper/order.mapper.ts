import {
  ContentOrder,
  Order,
  RequestProductOrder,
  UUID,
} from '../interfaces/order.interface';
import { CartItem } from '../services/order-cart.service';

export class OrderMapper {
  static mapRestOrderToOrder(restOrder: ContentOrder): Order {
    return {
      id: restOrder.id,
      mesa: restOrder.tableId ?? 0,
      estado: restOrder.orderStatus,
      productos: [],
      total: restOrder.totalPrice,
      createdAt: restOrder.createdAt,
    };
  }

  static mapRestOrdersToOrdersArray(restOrders: ContentOrder[]) {
    return restOrders.map(OrderMapper.mapRestOrderToOrder);
  }

  static mapCartItemToRequestProductOrder(
    orderId: UUID | undefined,
    cartItem: CartItem
  ): RequestProductOrder {
    return {
      orderId,
      subtotal: cartItem.subtotal,
      unitPrice: cartItem.product.price,
      productId: cartItem.product.id,
      quantity: cartItem.quantity,
    };
  }

  static mapCartItemsToRequestProductsOrder(
    orderId: UUID | undefined,
    cartItems: CartItem[]
  ): RequestProductOrder[] {
    return cartItems.map((item) =>
      OrderMapper.mapCartItemToRequestProductOrder(orderId, item)
    );
  }

  // static mapRequestOrderToContentOrder(order: RequestOrder): {};
}
