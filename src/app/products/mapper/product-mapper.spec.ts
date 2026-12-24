import { RestProductContent } from '../interfaces/product.type';
import { ProductMapper } from './product-mapper';

describe('ProductMapper', () => {
  it('conserva el stock mínimo', () => {
    const product = { id: 4, name: 'Inca Kola', stock: 3, minStock: 12 } as unknown as RestProductContent;
    expect(ProductMapper.mapRestProductToProduct(product)).toMatchObject({ stock: 3, minStock: 12 });
  });
});
