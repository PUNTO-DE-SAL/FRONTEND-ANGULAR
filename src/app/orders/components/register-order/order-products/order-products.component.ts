import { Component, computed, inject, input, output } from '@angular/core';

import { SearchProductInputComponent } from '@products/components/search-product-input/search-product-input.component';
import { Product } from '@products/interfaces/product.type';
import { injectProductCatalog } from '@products/utils/product-catalog';
import { LoadErrorComponent } from '@shared/components/load-error/load-error.component';
import { Table } from '@src/app/tables/interfaces/table.interface';
import { OrderCartService } from '../../../services/order-cart.service';
import { OrderProductItemComponent } from './order-product-item/order-product-item.component';
import { OrderProductTabsComponent } from './order-product-tabs/order-product-tabs.component';
import { SkeletonComponent } from '@shared/components/skeleton/skeleton.component';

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

  /** Primero los disponibles; dentro de cada grupo se conserva el orden del catálogo. */
  protected readonly products = computed(() =>
    [...this.catalog.products()].sort((a, b) => Number(b.available) - Number(a.available)),
  );

  protected onProductClick(product: Product) {
    if (product.available) this.cart.addProduct(product);
  }
}
