import { computed, inject, linkedSignal, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';

import { valueOr } from '@shared/utils/resource.utils';
import { matchesSearch } from '@shared/utils/search.utils';
import { Product, ProductType } from '../interfaces/product.type';
import { ProductService } from '../services/product.service';

/**
 * Categorías y productos de la categoría elegida (o de la búsqueda por nombre).
 * Se cargan todos de una vez: cambiar de categoría o buscar no espera al servidor.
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

  const productsResource = rxResource({
    params: () => productService.version(),
    stream: () => productService.fetchCatalog(),
  });

  /** Al recargar se conserva la lista anterior para que la pantalla no parpadee. */
  const allProducts = linkedSignal<
    { loaded: Product[] | undefined; loading: boolean },
    Product[] | undefined
  >({
    source: () => ({
      loaded: valueOr<Product[] | undefined>(productsResource, undefined),
      loading: productsResource.isLoading(),
    }),
    computation: ({ loaded, loading }, previous) =>
      loaded ?? (loading ? previous?.value : undefined),
  });

  const products = computed(() => {
    const all = allProducts() ?? [];
    const search = searchText().trim();
    return search
      ? all.filter(({ name }) => matchesSearch(name, search))
      : all.filter(({ productTypeId }) => productTypeId === category()?.id);
  });

  return {
    categoriesResource,
    categories,
    category,
    searchText,
    productsResource,
    products,
    /** Hay productos que mostrar, aunque se estén actualizando. */
    isReady: computed(() => categoriesResource.hasValue() && allProducts() !== undefined),
    isLoading: computed(
      () =>
        categoriesResource.isLoading() ||
        (productsResource.isLoading() && allProducts() === undefined),
    ),
  };
}
