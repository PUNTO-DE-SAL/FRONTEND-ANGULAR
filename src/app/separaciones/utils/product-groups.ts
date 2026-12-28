import { ProductsType } from '@products/interfaces/product.type';
import { ProductoParaSeparacion } from '@separaciones/interfaces/separacion.interface';

export interface ProductGroup {
  type: string;
  products: ProductoParaSeparacion[];
  available: number;
}

/** En el orden en que se arma un pedido; las demás categorías van al final. */
const TYPE_ORDER: string[] = [
  ProductsType.ENTRADAS,
  ProductsType.SEGUNDOS,
  ProductsType.CARTA,
  ProductsType.BEBIDAS,
  ProductsType.DESCARTABLES,
];

const position = (type: string) => {
  const index = TYPE_ORDER.indexOf(type);
  return index < 0 ? TYPE_ORDER.length : index;
};

/** Productos por tipo; en cada uno, lo agotado al final y el resto en orden alfabético. */
export function groupByType(products: ProductoParaSeparacion[]): ProductGroup[] {
  const byType = new Map<string, ProductoParaSeparacion[]>();
  for (const product of products) {
    const type = product.productType.toUpperCase();
    byType.set(type, [...(byType.get(type) ?? []), product]);
  }

  return [...byType]
    .map(([type, items]) => ({
      type,
      products: items.sort(
        (a, b) =>
          Number(a.soldOut) - Number(b.soldOut) || a.productName.localeCompare(b.productName, 'es'),
      ),
      available: items.filter(({ soldOut }) => !soldOut).length,
    }))
    .sort((a, b) => position(a.type) - position(b.type) || a.type.localeCompare(b.type, 'es'));
}
