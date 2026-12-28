import { HttpClient } from '@angular/common/http';
import { inject, Service, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { map, merge, Observable, of, tap } from 'rxjs';

import { environment } from '@environments/environment';
import { WebSocketService } from '@shared/services/websocket.service';
import {
  PartialProductUpdate,
  Product,
  ProductRequest,
  ProductType,
  ProductUpdateRequest,
  RESTProduct,
  RestProductContent,
  RESTProductType,
} from '../interfaces/product.type';
import { ProductMapper, ProductTypeMapper } from '../mapper/product-mapper';

const CACHE_TTL = 5 * 60 * 1000;
/** Categorías y productos se muestran completos, sin paginar. */
const ALL = { page: 1, limit: 500 };

@Service()
export class ProductService {
  private readonly http = inject(HttpClient);
  private readonly productsUrl = `${environment.API_URL}/products`;

  /** Evita repetir la petición al abrir cada pedido; se vacía con cada cambio de productos. */
  private readonly cache = new Map<string, { value: unknown; expiresAt: number }>();

  private readonly changes = signal(0);
  /** Aumenta con cada cambio de productos: inclúyelo en `params` para volver a cargar. */
  readonly version = this.changes.asReadonly();

  constructor() {
    // Cambios hechos por otros usuarios, o que se pudieron perder sin conexión
    const ws = inject(WebSocketService);
    merge(ws.productEvents$, ws.reconnected$)
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.notifyChange());
  }

  /** Cambia solo la disponibilidad del producto. */
  updateProduct({ id, available }: PartialProductUpdate): Observable<unknown> {
    return this.http
      .patch(`${this.productsUrl}/partial/${id}`, { available })
      .pipe(tap(() => this.notifyChange()));
  }

  createProduct(request: ProductRequest): Observable<Product> {
    return this.http.post<RestProductContent>(this.productsUrl, request).pipe(
      map(ProductMapper.mapRestProductToProduct),
      tap(() => this.notifyChange()),
    );
  }

  updateProductFull(id: number, request: ProductUpdateRequest): Observable<Product> {
    return this.http.put<RestProductContent>(`${this.productsUrl}/${id}`, request).pipe(
      map(ProductMapper.mapRestProductToProduct),
      tap(() => this.notifyChange()),
    );
  }

  updatePhoto(id: number, photo: Blob): Observable<Product> {
    const body = new FormData();
    body.append('file', photo, 'foto.jpg');
    return this.http.post<RestProductContent>(`${this.productsUrl}/${id}/image`, body).pipe(
      map(ProductMapper.mapRestProductToProduct),
      tap(() => this.notifyChange()),
    );
  }

  /** El backend responde con texto, no con JSON. */
  deleteProduct(id: number): Observable<string> {
    return this.http
      .delete(`${this.productsUrl}/${id}`, { responseType: 'text' })
      .pipe(tap(() => this.notifyChange()));
  }

  fetchProductById(id: number): Observable<Product> {
    return this.http
      .get<RestProductContent>(`${this.productsUrl}/${id}`)
      .pipe(map(ProductMapper.mapRestProductToProduct));
  }

  fetchAllProducts(limit = 500): Observable<Product[]> {
    return this.http
      .get<RESTProduct>(this.productsUrl, { params: { page: 1, limit } })
      .pipe(map(({ content }) => ProductMapper.mapRestProductsToProductArray(content)));
  }

  fetchProductsByIds(ids: number[]): Observable<Product[]> {
    return this.http.post<Product[]>(`${this.productsUrl}/find-by-ids`, ids);
  }

  /** Ids de los productos sin stock, insumos o porciones del día para vender ni una unidad. */
  fetchSoldOut(): Observable<number[]> {
    return this.http.get<number[]>(`${this.productsUrl}/sold-out`);
  }

  fetchProductsType(): Observable<ProductType[]> {
    return this.cached(
      'types',
      this.http
        .get<RESTProductType>(`${environment.API_URL}/products-types`, { params: ALL })
        .pipe(map(({ content }) => ProductTypeMapper.mapRestProductsTypeToProductTypeArray(content))),
    );
  }

  /** Todos los productos para elegir o buscar sin más peticiones; el stock puede estar atrasado. */
  fetchCatalog(): Observable<Product[]> {
    return this.cached('catalog', this.fetchAllProducts());
  }

  private cached<T>(key: string, request$: Observable<T>): Observable<T> {
    const entry = this.cache.get(key);
    if (entry && Date.now() < entry.expiresAt) return of(entry.value as T);

    return request$.pipe(
      tap((value) => this.cache.set(key, { value, expiresAt: Date.now() + CACHE_TTL })),
    );
  }

  private notifyChange() {
    this.cache.clear();
    this.changes.update((version) => version + 1);
  }
}
