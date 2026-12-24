import { computed, inject, linkedSignal, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';

import { debouncedSignal, valueOr } from '@shared/utils/resource.utils';
import { Product, ProductType } from '../interfaces/product.type';
import { ProductService } from '../services/product.service';

/**
 * Categorías y productos de la categoría elegida (o de la búsqueda por nombre).
 * Vuelve a cargar cuando algún producto cambia. Requiere contexto de inyección.
 */
export function injectProductCatalog() {
  const productService = inject(ProductService);

  const categoriesResource = rxResource({ stream: () => productService.fetchProductsType() });
  const categories = computed(() => valueOr<ProductType[]>(categoriesResource, []));

  /** La primera categoría queda elegida al cargar. */
  const category = linkedSignal<ProductType[], ProductType | null>({
    source: categories,
    computation: (types, previous) =>
      types.find(({ id }) => id === previous?.value?.id) ?? types[0] ?? null,
  });

  const searchText = signal('');
  const search = debouncedSignal(searchText, 500);

  const productsResource = rxResource({
    params: () => {
      const categoryId = category()?.id;
      if (!categoryId) return undefined;
      return { categoryId, search: search().trim(), version: productService.version() };
    },
    stream: ({ params: { categoryId, search } }) =>
      search ? productService.searchByName(search) : productService.fetchProductsByTypeId(categoryId),
  });

  return {
    categoriesResource,
    categories,
    category,
    searchText,
    productsResource,
    products: computed(() => valueOr<Product[]>(productsResource, [])),
    isLoading: computed(() => categoriesResource.isLoading() || productsResource.isLoading()),
  };
}
