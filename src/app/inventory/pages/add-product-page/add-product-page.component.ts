import { Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { form, FormRoot } from '@angular/forms/signals';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';

import { Product, ProductType } from '@products/interfaces/product.type';
import { ProductService } from '@products/services/product.service';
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
import { SkeletonComponent } from '@shared/components/skeleton/skeleton.component';

@Component({
  selector: 'app-add-product-page',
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
  ],
  templateUrl: './add-product-page.component.html',
})
export class AddProductPageComponent {
  private readonly productService = inject(ProductService);
  private readonly router = inject(Router);

  protected readonly typesResource = rxResource({
    stream: () => this.productService.fetchProductsType(),
  });
  protected readonly productTypes = computed(() => valueOr<ProductType[]>(this.typesResource, []));

  private readonly product = linkedSignal<ProductForm>(() => ({
    ...EMPTY_PRODUCT,
    typeId: String(this.productTypes()[0]?.id ?? ''),
  }));

  protected readonly selectedType = computed(() =>
    this.productTypes().find(({ id }) => String(id) === this.product().typeId),
  );
  protected readonly ownStock = computed(() => hasOwnStock(this.selectedType()));

  protected readonly productForm = form(
    this.product,
    productSchema(() => this.ownStock()),
    { submission: { action: () => this.save() } },
  );

  /** Fuera del formulario: un error devuelto por la acción lo dejaría inválido y no se podría reintentar. */
  protected readonly saveError = signal<string | null>(null);
  protected readonly photo = signal<Blob | null>(null);
  protected readonly showRecipeModal = signal(false);

  protected setRecipe(recipe: RecipeItem[]) {
    this.productForm.recipe().value.set(recipe);
  }

  protected removeRecipeItem(index: number) {
    this.setRecipe(this.product().recipe.filter((_, i) => i !== index));
  }

  protected goBack() {
    this.router.navigate(['/inventory/list'], { queryParamsHandling: 'preserve' });
  }

  private async save() {
    const { name, price, description, typeId, quantity, minStock, withoutRecipe, recipe } = this.product();
    this.saveError.set(null);
    let created: Product;
    try {
      created = await firstValueFrom(
        this.productService.createProduct({
          name: name.trim(),
          price: round2(price!),
          description: description.trim(),
          productTypeId: Number(typeId),
          ...(this.ownStock()
            ? { initialQuantity: quantity!, minStock: minStock ?? 0 }
            : { withoutRecipe, recipe: toRecipeRequest(recipe) }),
        }),
      );
    } catch (error) {
      this.saveError.set(errorMessage(error, 'Error al crear el producto'));
      return;
    }

    const photo = this.photo();
    if (photo) {
      try {
        await firstValueFrom(this.productService.updatePhoto(created.id, photo));
      } catch {
        // El producto ya existe: repetir el alta fallaría, así que la foto se reintenta al editarlo
        this.router.navigate(['/inventory/edit-product', created.id], {
          queryParams: { photoFailed: true },
          queryParamsHandling: 'merge',
        });
        return;
      }
    }
    this.goBack();
  }
}
