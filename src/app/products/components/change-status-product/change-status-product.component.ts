import { Component, inject, output, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { OrderProductItemComponent } from '@orders/components/register-order/order-products/order-product-item/order-product-item.component';
import { OrderProductTabsComponent } from '@orders/components/register-order/order-products/order-product-tabs/order-product-tabs.component';
import { LoadErrorComponent } from '@shared/components/load-error/load-error.component';
import { errorMessage } from '@shared/utils/http-error.utils';
import { PartialProductUpdate } from '../../interfaces/product.type';
import { ProductService } from '../../services/product.service';
import { injectProductCatalog } from '../../utils/product-catalog';
import { SearchProductInputComponent } from '../search-product-input/search-product-input.component';
import { SkeletonComponent } from '@shared/components/skeleton/skeleton.component';

@Component({
  selector: 'app-change-status-product',
  imports: [
    SkeletonComponent,
    OrderProductTabsComponent,
    OrderProductItemComponent,
    SearchProductInputComponent,
    LoadErrorComponent,
  ],
  templateUrl: './change-status-product.component.html',
})
export class ChangeStatusProductComponent {
  private readonly productService = inject(ProductService);

  readonly closeModal = output<void>();

  protected readonly catalog = injectProductCatalog();
  protected readonly updatingId = signal<number | null>(null);
  protected readonly updateError = signal<string | null>(null);

  protected async onProductStatusUpdated(update: PartialProductUpdate) {
    if (this.updatingId() !== null) return;
    this.updatingId.set(update.id);
    this.updateError.set(null);
    try {
      // El servicio avisa del cambio y el catálogo se vuelve a cargar solo
      await firstValueFrom(this.productService.updateProduct(update));
    } catch (error) {
      this.updateError.set(errorMessage(error, 'No se pudo cambiar la disponibilidad'));
    } finally {
      this.updatingId.set(null);
    }
  }
}
