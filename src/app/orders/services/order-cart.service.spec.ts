import { TestBed } from '@angular/core/testing';

import { Product } from '@products/interfaces/product.type';
import { OrderCartService } from './order-cart.service';

const lomo = { id: 6, name: 'Lomo', price: 10, productTypeName: 'SEGUNDOS' } as unknown as Product;

describe('OrderCartService: pedido guardado', () => {
  const setup = () => {
    const cart = TestBed.inject(OrderCartService);
    cart.setCurrentTable(1);
    cart.setOrderedProduct(lomo, 2, 1, 'pedido-1');
    return cart;
  };

  it('no deja quitar lo que cocina ya preparó', () => {
    const cart = setup();
    cart.updateQuantity(6, 0);
    expect(cart.cartItems()[0].quantity).toBe(2);
    cart.updateQuantity(6, 1);
    expect(cart.cartItems()[0].quantity).toBe(1);
  });

  it('conserva la cantidad editada cuando no se pudo guardar', () => {
    const cart = setup();
    cart.updateQuantity(6, 4);
    cart.restoreCart(1, cart.takeCart(1), 'sin sal');

    cart.setOrderedProduct(lomo, 2, 1, 'pedido-1');
    expect(cart.cartItems()[0].quantity).toBe(4);
    expect(cart.restoredComment(1)).toBe('sin sal');

    // Lo de otro pedido no cuenta
    cart.setOrderedProduct(lomo, 3, 0, 'pedido-2');
    expect(cart.cartItems()[0].quantity).toBe(3);
  });
});
