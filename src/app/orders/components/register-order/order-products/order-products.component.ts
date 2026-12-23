import {
  Component,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  ChangeDetectionStrategy
} from '@angular/core';
import { OrderProductItemComponent } from './order-product-item/order-product-item.component';
import { OrderProductTabsComponent } from './order-product-tabs/order-product-tabs.component';
import { Table } from '@src/app/tables/interfaces/table.interface';
import {
  Product,
  ProductType,
} from '@src/app/products/interfaces/product.type';
import { OrderCartService } from '@src/app/orders/services/order-cart.service';
import { ProductService } from '@src/app/products/services/product.service';
import { rxResource } from '@angular/core/rxjs-interop';
import { of } from 'rxjs';
import { SearchProductInputComponent } from '@src/app/products/components/search-product-input/search-product-input.component';

@Component({
  selector: 'app-order-products',
  imports: [
    OrderProductItemComponent,
    OrderProductTabsComponent,
    SearchProductInputComponent,
  ],
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './order-products.component.html',
})
export class OrderProductsComponent {
  private orderCartService = inject(OrderCartService);
  private productService = inject(ProductService);

  selectedTable = input<Table | null | undefined>(null);
  productTypes = input.required<ProductType[]>({});

  closeModal = output<void>();
  debouncedSearch = signal<string | null>(null);

  selectedCategoryId = signal<number | null>(null);

  products = computed(() => {
    return this.filteredProducts.value();
  });

  constructor() {
    effect(() => {
      const table = this.selectedTable();
      if (table) {
        this.orderCartService.setCurrentTable(table.id);
      }
    });
  }

  filteredProducts = rxResource({
    params: () => ({
      categoryId: this.selectedCategoryId(),
      refreshTrigger: this.productService.refreshTrigger$(),
      search: this.debouncedSearch(),
    }),
    stream: ({ params }) => {
      if (!params.categoryId) return of([]);

      const search = (params.search ?? '').toString().trim();

      if (search.length > 0) {
        return this.productService.fetchProductsByNameContainig(search);
      }

      return this.productService.fetchProductsByTypeId(params.categoryId);
    },
  });

  onCloseModal() {
    this.closeModal.emit();
  }

  onProductClick(product: Product) {
    if (!product.available) return;

    this.orderCartService.addProduct(product);
  }

  onCategorySelected(category: ProductType) {
    this.selectedCategoryId.set(category.id);
  }
}
