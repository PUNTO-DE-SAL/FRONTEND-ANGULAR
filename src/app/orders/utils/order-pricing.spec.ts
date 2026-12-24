import { chargedQuantities, orderTotal, splitIgv } from './order-pricing';

const line = (typeName: string, quantity: number, unitPrice: number) => ({
  typeName,
  quantity,
  unitPrice,
});

describe('order-pricing', () => {
  it('no cobra las entradas incluidas con un segundo', () => {
    expect(orderTotal([line('SEGUNDOS', 2, 10), line('ENTRADAS', 2, 5)])).toBe(20);
  });

  it('cobra las entradas excedentes más caras', () => {
    const lines = [
      line('ENTRADAS', 2, 4),
      line('SEGUNDOS', 1, 10),
      line('ENTRADAS', 1, 6),
    ];
    expect(chargedQuantities(lines)).toEqual([1, 1, 1]);
    expect(orderTotal(lines)).toBe(20);
  });

  it('siempre cobra bebidas y carta', () => {
    expect(orderTotal([line('BEBIDAS', 2, 3.5), line('CARTA', 1, 12)])).toBe(19);
  });

  it('desglosa el IGV sin aumentar el total', () => {
    const { subtotal, igv } = splitIgv(11.8, 18);
    expect(subtotal).toBe(10);
    expect(igv).toBe(1.8);
    expect(splitIgv(11.05, 10.5)).toEqual({ subtotal: 10, igv: 1.05 });
  });
});
