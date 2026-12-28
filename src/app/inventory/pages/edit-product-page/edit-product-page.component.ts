import { booleanAttribute, Component, computed, inject, input, linkedSignal, numberAttribute, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { form, FormRoot } from '@angular/forms/signals';
import { Router } from '@angular/router';
import { firstValueFrom, forkJoin } from 'rxjs';

import { Product, ProductType } from '@products/interfaces/product.type';
import { ProductService } from '@products/services/product.service';
import { ConfirmDialogComponent } from '@shared/components/confirm-dialog/confirm-dialog.component';
import { FieldErrorComponent } from '@shared/components/field-error/field-error.component';
import { LoadErrorComponent } from '@shared/components/load-error/load-error.component';
import { errorMessage } from '@shared/utils/http-error.utils';
import { valueOr } from '@shared/utils/resource.utils';
import { ProductFieldsComponent } from '../../components/product-fields/product-fields.component';
import { ProductPhotoComponent } from '../../components/product-photo/product-photo.component';
import { RecipeModalComponent } from '../../components/recipe-modal/recipe-modal.component';
import { RecipeSectionComponent } from '../../components/recipe-section/recipe-section.component';
import { StockSectionComponent } from '../../components/stock-section/stock-section.component';
import {
  EMPTY_PRODUCT,
  hasOwnStock,
  ProductForm,
  productSchema,
  RecipeItem,
  round2,
  toRecipeRequest,
} from '../../forms/product.form';
import { ProductInventoryResponse } from '../../interfaces/inventory.interface';
import { InventoryService } from '../../services/inventory.service';
import { SkeletonComponent } from '@shared/components/skeleton/skeleton.component';

interface ProductDetail {
  product: Product;
  types: ProductType[];
  recipe: ProductInventoryResponse[];
}

@Component({
  selector: 'app-edit-product-page',
  imports: [
    SkeletonComponent,
    FormRoot,
    RecipeModalComponent,
    ProductFieldsComponent,
    ProductPhotoComponent,
    RecipeSectionComponent,
    StockSectionComponent,
    FieldErrorComponent,
    LoadErrorComponent,
    ConfirmDialogComponent,
  ],
  templateUrl: './edit-product-page.component.html',
})
export class EditProductPageComponent {
  private readonly productService = inject(ProductService);
  private readonly inventoryService = inject(InventoryService);
  private readonly router = inject(Router);

  /** Parámetro `:id` de la ruta. */
  readonly id = input.required({ transform: numberAttribute });

  /** Llega desde el alta: el producto se creó, pero su foto no se pudo subir. */
  readonly photoFailed = input(false, { transform: booleanAttribute });

  protected readonly detailResource = rxResource({
    params: () => this.id(),
    stream: ({ params: id }) =>
      forkJoin({
        product: this.productService.fetchProductById(id),
        types: this.productService.fetchProductsType(),
        recipe: this.inventoryService.getRecipe(id),
      }),
  });
  private readonly detail = computed(() =>
    valueOr<ProductDetail | null>(this.detailResource, null),
  );
  protected readonly originalProduct = computed(() => this.detail()?.product ?? null);
  protected readonly productTypes = computed(() => this.detail()?.types ?? []);

  /** Si el producto guardado se controla por stock propio (bebida o descartable). */
  protected readonly hadOwnStock = computed(() =>
    hasOwnStock(this.findType(String(this.originalProduct()?.productTypeId))),
  );
  /** Registro de stock del producto; en un plato las filas de la receta son sus ingredientes. */
  protected readonly stock = computed(() =>
    this.hadOwnStock() ? (this.detail()?.recipe[0] ?? null) : null,
  );

  private readonly product = linkedSignal<ProductForm>(() => {
    const detail = this.detail();
    if (!detail) return EMPTY_PRODUCT;
    const { product, recipe } = detail;
    return {
      name: product.name,
      price: product.price,
      description: product.description ?? '',
      typeId: String(product.productTypeId),
      quantity: this.stock()?.inventoryQuantityAvailable ?? 0,
      minStock: product.minStock ?? 0,
      withoutRecipe: product.withoutRecipe ?? false,
      recipe: this.hadOwnStock()
        ? []
        : recipe.map(({ inventoryId, inventoryName, quantity, unitOfMeasure }) => ({
            inventoryId,
            name: inventoryName || 'Ingrediente',
            quantity,
            unitOfMeasure,
          })),
    };
  });

  protected readonly selectedType = computed(() => this.findType(this.product().typeId));
  protected readonly ownStock = computed(() => hasOwnStock(this.selectedType()));

  /** Aviso cuando cambiar de categoría elimina la receta o el inventario actual. */
  protected readonly categoryChangeWarning = computed(() => {
    if (this.hadOwnStock() === this.ownStock()) return null;
    return this.ownStock()
      ? 'Al cambiar a esta categoría, se eliminará la receta actual y se creará un registro de inventario.'
      : 'Al cambiar a esta categoría, se eliminará el registro de inventario asociado y deberás configurar una receta.';
  });

  protected readonly productForm = form(
    this.product,
    productSchema(() => this.ownStock()),
    { submission: { action: () => this.save() } },
  );

  /** Fuera del formulario: un error devuelto por la acción lo dejaría inválido y no se podría reintentar. */
  protected readonly saveError = signal<string | null>(null);
  protected readonly photo = signal<Blob | null>(null);
  protected readonly showRecipeModal = signal(false);
  protected readonly confirmingDelete = signal(false);
  protected readonly isDeleting = signal(false);
  protected readonly deleteError = signal<string | null>(null);

  protected setRecipe(recipe: RecipeItem[]) {
    this.productForm.recipe().value.set(recipe);
  }

  protected removeRecipeItem(index: number) {
    this.setRecipe(this.product().recipe.filter((_, i) => i !== index));
  }

  protected goBack() {
    this.router.navigate(['/inventory/list'], {
      queryParams: { photoFailed: null },
      queryParamsHandling: 'merge',
    });
  }

  protected askDelete() {
    this.deleteError.set(null);
    this.confirmingDelete.set(true);
  }

  protected async delete() {
    this.isDeleting.set(true);
    try {
      await firstValueFrom(this.productService.deleteProduct(this.id()));
      this.goBack();
    } catch (error) {
      this.deleteError.set(errorMessage(error, 'Error al eliminar el producto'));
    } finally {
      this.isDeleting.set(false);
    }
  }

  private findType(typeId: string): ProductType | undefined {
    return this.productTypes().find(({ id }) => String(id) === typeId);
  }

  private async save() {
    const { name, price, description, typeId, quantity, minStock, withoutRecipe, recipe } = this.product();
    this.saveError.set(null);
    const original = this.originalProduct();
    const stock = this.stock();

    try {
      // Primero la foto: si falla, reintentar no vuelve a aplicar el cambio de stock
      const photo = this.photo();
      if (photo) {
        await firstValueFrom(this.productService.updatePhoto(this.id(), photo));
      }
      await firstValueFrom(
        this.productService.updateProductFull(this.id(), {
          name: name.trim(),
          price: round2(price!),
          description: description.trim(),
          productTypeId: Number(typeId),
          active: original?.active ?? true,
          available: original?.available ?? true,
          ...(this.ownStock()
            ? { initialQuantity: quantity ?? 0, minStock: minStock ?? 0 }
            : { withoutRecipe, recipe: toRecipeRequest(recipe) }),
        }),
      );
      // El stock existente se actualiza aparte; el de un plato convertido lo crea el backend
      if (this.ownStock() && stock) {
        // La cantidad solo si se cambió: mientras se editaba pudo haber ventas
        const previousQuantity = stock.inventoryQuantityAvailable ?? 0;
        await firstValueFrom(
          this.inventoryService.update(stock.inventoryId, {
            ...(quantity !== previousQuantity && { quantity: quantity ?? 0, previousQuantity }),
            minStock: minStock ?? 0,
          }),
        );
      }
      this.goBack();
    } catch (error) {
      this.saveError.set(errorMessage(error, 'Error al actualizar el producto'));
    }
  }
}
