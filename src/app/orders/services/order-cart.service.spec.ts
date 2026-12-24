import { TestBed } from '@angular/core/testing';

import { Product } from '@products/interfaces/product.type';
import { ContentOrder } from '../interfaces/order.interface';
import { OrderCartService } from './order-cart.service';

const product = (id: number, price = 10, productTypeName = 'SEGUNDOS') =>
  ({ id, name: `Plato ${id}`, price, productTypeName }) as unknown as Product;
const line = (productId: number, quantity: number, servedQuantity = 0) => ({
  productId, quantity, servedQuantity, unitPrice: 10, productTypeName: 'SEGUNDOS',
});
const order = (id: string, revision: number, ...productOrders: object[]) =>
  ({ id, revision, productOrders }) as unknown as ContentOrder;
const products = new Map([6, 7, 8].map((id) => [id, product(id)]));

describe('OrderCartService: pedido guardado', () => {
  const setup = () => {
    const cart = TestBed.inject(OrderCartService);
    cart.setCurrentTable(1);
    cart.loadOrder(order('pedido-1', 0, line(6, 2, 1)), products);
    return cart;
  };
  const quantities = (cart: OrderCartService) =>
    Object.fromEntries(cart.cartItems().map(({ product, quantity }) => [product.id, quantity]));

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

    cart.loadOrder(order('pedido-1', 0, line(6, 2, 1)), products);
    expect(quantities(cart)).toEqual({ 6: 4 });
    expect(cart.restoredComment(1)).toBe('sin sal');

    // Lo de otro pedido no cuenta
    cart.loadOrder(order('pedido-2', 0, line(6, 3)), products);
    expect(quantities(cart)).toEqual({ 6: 3 });
  });

  it('si otra persona cambió el pedido vale lo guardado y se conserva lo agregado', () => {
    const cart = setup();
    cart.updateQuantity(6, 5);
    cart.addProduct(product(8));
    cart.restoreAdded(1, cart.takeCart(1));
    expect(quantities(cart)).toEqual({ 8: 1 });

    cart.loadOrder(order('pedido-1', 1, line(6, 2, 1), line(7, 1)), products);
    expect(quantities(cart)).toEqual({ 6: 2, 7: 1, 8: 1 });
  });

  it('descarta las líneas de una versión anterior aunque ya no estén en el pedido', () => {
    const cart = setup();
    cart.loadOrder(order('pedido-1', 1, line(7, 1)), products);
    expect(quantities(cart)).toEqual({ 7: 1 });
  });

  it('usa el precio y el tipo con que se pidió, no los actuales', () => {
    const cart = TestBed.inject(OrderCartService);
    cart.setCurrentTable(2);
    cart.loadOrder(order('pedido-3', 0, line(6, 1)), new Map([[6, product(6, 25, 'ENTRADAS')]]));
    cart.addProduct(product(6, 25, 'ENTRADAS'));
    expect(cart.total()).toBe(20);
  });
});
