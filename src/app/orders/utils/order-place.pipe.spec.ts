import { orderPlace, orderPlaceIcon } from './order-place.pipe';

describe('orderPlace', () => {
  it('nombra la mesa, o la separación si el pedido no tiene mesa', () => {
    expect(orderPlace({ tableNumber: '7', customerName: null })).toBe('Mesa 7');
    expect(orderPlace({ tableNumber: null, customerName: 'Rosa', separacionId: 3 })).toBe('Separación de Rosa');
  });

  it('sin mesa ni separación es para llevar', () => {
    const order = { tableNumber: null, customerName: 'Ana', separacionId: null };
    expect(orderPlace(order)).toBe('Para llevar: Ana');
    expect(orderPlaceIcon(order)).toBe('fa-bag-shopping');
  });
});
