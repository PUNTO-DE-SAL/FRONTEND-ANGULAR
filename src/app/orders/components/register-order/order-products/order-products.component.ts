import { Component, computed, inject, input, output } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { catchError, EMPTY, map, merge, of, startWith, switchMap, timeout } from 'rxjs';

import { SearchProductInputComponent } from '@products/components/search-product-input/search-product-input.component';
import { Product } from '@products/interfaces/product.type';
import { ProductService } from '@products/services/product.service';
import { injectProductCatalog } from '@products/utils/product-catalog';
import { LoadErrorComponent } from '@shared/components/load-error/load-error.component';
import { WebSocketService } from '@shared/services/websocket.service';
import { Table } from '@src/app/tables/interfaces/table.interface';
import { OrderCartService } from '../../../services/order-cart.service';
import { OrderProductItemComponent } from './order-product-item/order-product-item.component';
import { OrderProductTabsComponent } from './order-product-tabs/order-product-tabs.component';
import { SkeletonComponent } from '@shared/components/skeleton/skeleton.component';

const SOLD_OUT_TIMEOUT_MS = 5000;

@Component({
  selector: 'app-order-products',
  imports: [
    SkeletonComponent,
    OrderProductItemComponent,
    OrderProductTabsComponent,
    SearchProductInputComponent,
    LoadErrorComponent,
  ],
  templateUrl: './order-products.component.html',
})
export class OrderProductsComponent {
  private readonly cart = inject(OrderCartService);

  readonly selectedTable = input.required<Table | null>();
  readonly closeModal = output<void>();

  protected readonly catalog = injectProductCatalog();

  /** `undefined` hasta la primera respuesta: así la lista no se reordena bajo el dedo al abrir. */
  protected readonly soldOut = this.injectSoldOut();

  /** Primero los que se pueden pedir; dentro de cada grupo se conserva el orden del catálogo. */
  protected readonly products = computed(() =>
    [...this.catalog.products()].sort(
      (a, b) => Number(this.canOrder(b)) - Number(this.canOrder(a)),
    ),
  );

  protected onProductClick(product: Product) {
    if (this.canOrder(product)) this.cart.addProduct(product);
  }

  private canOrder({ id, available }: Product): boolean {
    return available && !this.soldOut()?.has(id);
  }

  /**
   * Se vuelve a consultar con cada venta, separación o reposición. Si falla no impide vender:
   * vale lo último que se supo, y el servidor revisa igual al guardar.
   */
  private injectSoldOut() {
    const productService = inject(ProductService);
    const ws = inject(WebSocketService);
    let known = false;
    return toSignal(
      merge(ws.orderEvents$, ws.separacionEvents$, ws.productEvents$, ws.reconnected$).pipe(
        startWith(null),
        switchMap(() =>
          productService.fetchSoldOut().pipe(
            timeout(SOLD_OUT_TIMEOUT_MS),
            catchError(() => (known ? EMPTY : of([]))),
          ),
        ),
        map((ids) => {
          known = true;
          return new Set(ids);
        }),
      ),
    );
  }
}
