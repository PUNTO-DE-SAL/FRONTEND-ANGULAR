import { TestBed } from '@angular/core/testing';

import { Product } from '@products/interfaces/product.type';
import { ContentOrder } from '../interfaces/order.interface';
import { OrderCartService, TAKEAWAY_CART } from './order-cart.service';

const product = (id: number, price = 10, productTypeName = 'SEGUNDOS') =>
  ({ id, name: `Plato ${id}`, price, productTypeName }) as unknown as Product;
const line = (productId: number, quantity: number, servedQuantity = 0) => ({
  productId, quantity, servedQuantity, unitPrice: 10, productTypeName: 'SEGUNDOS',
});
const order = (id: string, revision: number, ...productOrders: object[]) =>
  ({ id, revision, productOrders }) as unknown as ContentOrder;
const products = new Map([6, 7, 8].map((id) => [id, product(id)]));

afterEach(() => sessionStorage.clear());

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

describe('OrderCartService: cortes de conexión', () => {
  const setup = () => {
    const cart = TestBed.inject(OrderCartService);
    cart.setCurrentTable(1);
    return cart;
  };
  const withPlate = () => {
    const cart = setup();
    cart.addProduct(product(6));
    return cart;
  };
  /** Como recargar la página: el servicio nace de nuevo con lo guardado. */
  const reloadPage = () => {
    TestBed.tick();
    TestBed.resetTestingModule();
    return setup();
  };
  const sent = { tableId: 1, comment: 'sin sal' };

  it('el pedido a medio armar sobrevive a recargar la página, también durante el envío', () => {
    withPlate().startSending(sent, true);
    const cart = reloadPage();
    expect(cart.cartItems()[0].product.id).toBe(6);
    expect(cart.restoredComment(1)).toBe('sin sal');
    expect(cart.sendingTables().size).toBe(0);
    expect(cart.confirmSent(1, order('nuevo', 0, line(6, 1)))).toBe(true);
    expect(reloadPage().cartItems()).toEqual([]);
  });

  it('no recupera lo de otro día ni datos dañados', () => {
    withPlate();
    TestBed.tick();
    const stored = JSON.parse(sessionStorage.getItem('pds-carts')!);
    TestBed.resetTestingModule();
    sessionStorage.setItem('pds-carts', JSON.stringify({ ...stored, savedAt: Date.now() - 86_400_000 }));
    expect(setup().cartItems()).toEqual([]);

    TestBed.resetTestingModule();
    sessionStorage.setItem('pds-carts', '{"savedAt":9999999999999,"carts":5}');
    expect(setup().cartItems()).toEqual([]);
  });

  it('solo da por guardado el pedido que coincide con el enviado sin respuesta', () => {
    const cart = withPlate();
    const same = order('nuevo', 0, line(6, 1));
    expect(cart.confirmSent(1, same)).toBe(false); // Todavía no se envió

    cart.startSending(sent, true);
    expect(cart.confirmSent(1, same)).toBe(false); // Falta la respuesta
    cart.finishSending(1, false);
    expect(cart.confirmSent(1, order('de otro', 0, line(6, 3)))).toBe(false);
    expect(cart.cartItems().length).toBe(1);
    expect(cart.confirmSent(1, same)).toBe(true);
    expect(cart.cartItems()).toEqual([]);
  });

  it('si el servidor lo rechazó, un pedido igual de otra persona no vacía el carrito', () => {
    const cart = withPlate();
    cart.startSending(sent, true);
    cart.finishSending(1, true);
    expect(cart.confirmSent(1, order('de otro', 0, line(6, 1)))).toBe(false);
  });

  it('lo editado de un pedido cerrado no pasa al siguiente cliente', () => {
    const cart = setup();
    cart.loadOrder(order('pedido-1', 0, line(6, 2)), products);
    cart.discardEdited(1);
    expect(cart.cartItems()).toEqual([]);
    cart.addProduct(product(7));
    cart.discardEdited(1);
    expect(cart.cartItems().length).toBe(1);
  });

  it('el pedido para llevar conserva su nombre hasta confirmarse', () => {
    const cart = setup();
    cart.setCurrentTable(TAKEAWAY_CART);
    cart.addProduct(product(6));
    cart.startSending({ tableId: TAKEAWAY_CART, comment: '', customerName: 'Ana' }, true);
    const reloaded = reloadPage();
    expect(reloaded.takeawayName()).toBe('Ana');
    expect(reloaded.confirmSent(TAKEAWAY_CART, order('nuevo', 0, line(6, 1)))).toBe(true);
    expect(reloaded.takeawayName()).toBe('');
  });
});
