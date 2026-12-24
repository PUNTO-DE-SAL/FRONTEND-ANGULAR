import { orderPlace } from './order-place.pipe';

describe('orderPlace', () => {
  it('nombra la mesa, o la separación si el pedido no tiene mesa', () => {
    expect(orderPlace({ tableNumber: '7', customerName: null })).toBe('Mesa 7');
    expect(orderPlace({ tableNumber: null, customerName: 'Rosa' })).toBe('Separación de Rosa');
  });
});
