import { ProductsType } from '@src/app/products/interfaces/product.type';

export interface PricedLine {
  typeName: string;
  quantity: number;
  unitPrice: number;
}

export const roundMoney = (value: number): number =>
  Math.round((value + Number.EPSILON) * 100) / 100;

/**
 * Unidades que se cobran de cada línea, en el mismo orden recibido.
 * Cada segundo incluye una entrada; si sobran entradas se cobran las más caras,
 * igual que `calculateOrderPrice` en el backend.
 */
export function chargedQuantities(lines: PricedLine[]): number[] {
  const isType = (line: PricedLine, type: ProductsType) =>
    line.typeName?.toUpperCase() === type;
  const units = (type: ProductsType) =>
    lines
      .filter((line) => isType(line, type))
      .reduce((sum, line) => sum + line.quantity, 0);

  let excess = Math.max(
    0,
    units(ProductsType.ENTRADAS) - units(ProductsType.SEGUNDOS),
  );
  const charged = lines.map((line) =>
    isType(line, ProductsType.ENTRADAS) ? 0 : line.quantity,
  );

  lines
    .map((line, index) => ({ line, index }))
    .filter(({ line }) => isType(line, ProductsType.ENTRADAS))
    .sort((a, b) => b.line.unitPrice - a.line.unitPrice)
    .forEach(({ line, index }) => {
      charged[index] = Math.min(line.quantity, excess);
      excess -= charged[index];
    });

  return charged;
}

export function orderTotal(lines: PricedLine[]): number {
  const charged = chargedQuantities(lines);
  return roundMoney(
    lines.reduce((sum, line, i) => sum + line.unitPrice * charged[i], 0),
  );
}

/** Los precios de la carta ya incluyen IGV: se desglosa, no se suma. `rate` va en porcentaje. */
export function splitIgv(total: number, rate: number): { subtotal: number; igv: number } {
  const subtotal = roundMoney(total / (1 + rate / 100));
  return { subtotal, igv: roundMoney(total - subtotal) };
}
