import { Component, computed, DestroyRef, inject, linkedSignal, output, signal } from '@angular/core';
import { rxResource, takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { applyEach, form, FormField, FormRoot, min } from '@angular/forms/signals';
import { firstValueFrom, map, timer } from 'rxjs';

import { MenuDiarioItem } from '@menu/interfaces/menu.interface';
import { MenuDiarioService } from '@menu/services/menu-diario.service';
import { Product, ProductsType } from '@products/interfaces/product.type';
import { ProductService } from '@products/services/product.service';
import { LoadErrorComponent } from '@shared/components/load-error/load-error.component';
import { wholeNumber } from '@shared/utils/form-rules.utils';
import { serverError } from '@shared/utils/http-error.utils';
import { valueOr } from '@shared/utils/resource.utils';
import { SkeletonComponent } from '@shared/components/skeleton/skeleton.component';

/** Tipos que no se preparan en cocina y no llevan porciones. */
const WITHOUT_PORTIONS: string[] = [ProductsType.BEBIDAS, ProductsType.DESCARTABLES];

@Component({
  selector: 'app-menu-diario-modal',
  imports: [SkeletonComponent, FormRoot, FormField, LoadErrorComponent],
  templateUrl: './menu-diario-modal.component.html',
})
export class MenuDiarioModalComponent {
  private readonly menuService = inject(MenuDiarioService);
  private readonly productService = inject(ProductService);
  private readonly destroyRef = inject(DestroyRef);

  readonly closeModal = output<void>();

  protected readonly productsResource = rxResource({
    stream: () =>
      this.productService.fetchAllProducts().pipe(
        map((products) =>
          products.filter(
            ({ available, active, productTypeName }) =>
              available && active && !WITHOUT_PORTIONS.includes(productTypeName.toUpperCase()),
          ),
        ),
      ),
  });
  protected readonly menuResource = rxResource({ stream: () => this.menuService.findToday() });

  protected readonly products = computed(() => valueOr<Product[]>(this.productsResource, []));
  private readonly savedItems = computed(
    () =>
      new Map(
        valueOr<MenuDiarioItem[]>(this.menuResource, []).map((item) => [item.productId, item]),
      ),
  );
  protected readonly isReady = computed(
    () => this.productsResource.hasValue() && this.menuResource.hasValue(),
  );
  protected readonly isLoading = computed(
    () => this.productsResource.isLoading() || this.menuResource.isLoading(),
  );

  protected readonly rows = computed(() =>
    this.products().map((product, index) => {
      const used = this.savedItems().get(product.id)?.usedPortions ?? 0;
      const estimated = this.portions()[index]?.portions ?? 0;
      return {
        product,
        used,
        /** Sin porciones estimadas no hay límite */
        remaining: estimated > 0 ? Math.max(0, estimated - used) : null,
      };
    }),
  );

  /** Una fila por producto, en el mismo orden que `products`. */
  private readonly portions = linkedSignal<{ productId: number; portions: number | null }[]>(() =>
    this.products().map(({ id }) => ({
      productId: id,
      portions: this.savedItems().get(id)?.estimatedPortions ?? 0,
    })),
  );

  protected readonly portionsForm = form(
    this.portions,
    (rows) => {
      applyEach(rows, (row) => {
        min(row.portions, 0, { message: 'No puede ser negativo' });
        wholeNumber(row.portions, 'Usa números enteros');
      });
    },
    { submission: { action: () => this.save() } },
  );

  protected readonly saved = signal(false);

  private async save() {
    // El 0 se envía solo si había un límite: así se quita
    const items = this.portions().flatMap(({ productId, portions }) =>
      portions || this.savedItems().has(productId)
        ? [{ productId, estimatedPortions: portions ?? 0 }]
        : [],
    );
    if (items.length === 0) {
      this.closeModal.emit();
      return null;
    }

    try {
      await firstValueFrom(this.menuService.saveBulk(items));
    } catch (error) {
      return serverError(error, 'Error al guardar');
    }

    this.saved.set(true);
    timer(1200)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.closeModal.emit());
    return null;
  }
}
