import { groupByType } from './product-groups';

const product = (productName: string, productType: string, soldOut = false) => ({
  productId: 1, productName, productType, productPrice: 5, imageUrl: null, remainingPortions: null, soldOut,
});

describe('groupByType', () => {
  it('separa por tipo y ordena por disponibilidad y luego por nombre', () => {
    const groups = groupByType([
      product('Tequeños', 'POSTRES'),
      product('Seco', 'SEGUNDOS'),
      product('Ají de gallina', 'SEGUNDOS', true),
      product('Ñoquis', 'SEGUNDOS'),
      product('Árbol de brócoli', 'SEGUNDOS'),
      product('Huancaína', 'ENTRADAS'),
    ]);

    expect(groups.map(({ type }) => type)).toEqual(['ENTRADAS', 'SEGUNDOS', 'POSTRES']);
    expect(groups[1].products.map(({ productName }) => productName)).toEqual([
      'Árbol de brócoli', 'Ñoquis', 'Seco', 'Ají de gallina',
    ]);
    expect(groups[1].available).toBe(3);
  });
});
