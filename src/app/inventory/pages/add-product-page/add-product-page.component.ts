import { Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { form, FormRoot } from '@angular/forms/signals';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';

import { ProductType } from '@products/interfaces/product.type';
import { ProductService } from '@products/services/product.service';
import { FieldErrorComponent } from '@shared/components/field-error/field-error.component';
import { LoadErrorComponent } from '@shared/components/load-error/load-error.component';
import { serverError } from '@shared/utils/http-error.utils';
import { valueOr } from '@shared/utils/resource.utils';
import { ProductFieldsComponent } from '../../components/product-fields/product-fields.component';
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

  protected readonly showRecipeModal = signal(false);

  protected setRecipe(recipe: RecipeItem[]) {
    this.productForm.recipe().value.set(recipe);
  }

  protected removeRecipeItem(index: number) {
    this.setRecipe(this.product().recipe.filter((_, i) => i !== index));
  }

  protected goBack() {
    this.router.navigate(['/inventory']);
  }

  private async save() {
    const { name, price, description, typeId, quantity, minStock, recipe } = this.product();
    try {
      await firstValueFrom(
        this.productService.createProduct({
          name: name.trim(),
          price: round2(price!),
          description: description.trim(),
          productTypeId: Number(typeId),
          ...(this.ownStock()
            ? { initialQuantity: quantity!, minStock: minStock ?? 0 }
            : { recipe: toRecipeRequest(recipe) }),
        }),
      );
      this.goBack();
      return null;
    } catch (error) {
      return serverError(error, 'Error al crear el producto');
    }
  }
}
