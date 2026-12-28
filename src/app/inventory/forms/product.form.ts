import { schema, validate } from '@angular/forms/signals';

import { ProductType, RecipeItemRequest } from '@products/interfaces/product.type';
import { minimumStockError, notBlank } from '@shared/utils/form-rules.utils';
import { UnitOfMeasure } from '../interfaces/inventory.interface';

export interface RecipeItem {
  inventoryId: number;
  name: string;
  quantity: number;
  unitOfMeasure: UnitOfMeasure;
}

export interface ProductForm {
  name: string;
  price: number | null;
  description: string;
  /** Un `select` nativo trabaja con texto: se convierte a número al enviar. */
  typeId: string;
  /** Solo bebidas y descartables. */
  quantity: number | null;
  /** Solo bebidas y descartables. */
  minStock: number | null;
  /** Solo platos: se vende sin descontar insumos. */
  withoutRecipe: boolean;
  /** Solo platos. */
  recipe: RecipeItem[];
}

export const EMPTY_PRODUCT: ProductForm = {
  name: '',
  price: null,
  description: '',
  typeId: '',
  quantity: null,
  minStock: 0,
  withoutRecipe: false,
  recipe: [],
};

export const round2 = (value: number) => Math.round(value * 100) / 100;
/** Una receta puede usar milésimas de kilo: se guardan 6 decimales. */
export const roundRecipe = (value: number) => Math.round(value * 1e6) / 1e6;

/** Bebidas y descartables se controlan por stock propio; los platos, por receta. */
export function hasOwnStock(type: ProductType | undefined): boolean {
  return ['BEBIDAS', 'DESCARTABLES'].includes(type?.name.toUpperCase() ?? '');
}

export function productSchema(ownStock: () => boolean) {
  return schema<ProductForm>((path) => {
    notBlank(path.name, 'El nombre es requerido');
    validate(path.price, ({ value }) =>
      (value() ?? 0) > 0 ? null : { kind: 'price', message: 'El precio debe ser mayor a 0' },
    );
    validate(path.typeId, ({ value }) =>
      value() ? null : { kind: 'required', message: 'Debe seleccionar una categoría' },
    );
    validate(path.quantity, ({ value }) => {
      if (!ownStock()) return null;
      const quantity = value();
      return quantity !== null && quantity >= 0 && Number.isInteger(quantity)
        ? null
        : { kind: 'quantity', message: 'Ingresa una cantidad entera que no sea negativa' };
    });
    validate(path.minStock, ({ value }) =>
      ownStock() ? minimumStockError(value(), true) : null,
    );
    validate(path.recipe, ({ value, valueOf }) =>
      ownStock() || valueOf(path.withoutRecipe) || value().length
        ? null
        : { kind: 'recipe', message: 'Agrega al menos un ingrediente o marca que se vende sin receta' },
    );
  });
}

export function toRecipeRequest(recipe: RecipeItem[]): RecipeItemRequest[] {
  return recipe.map(({ inventoryId, quantity, unitOfMeasure }) => ({
    inventoryId,
    quantity,
    unitOfMeasure,
  }));
}
