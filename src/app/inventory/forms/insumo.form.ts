import { schema, validate } from '@angular/forms/signals';

import { minimumStockError, notBlank } from '@shared/utils/form-rules.utils';
import { InventoryRequest, InventoryType, UnitOfMeasure, validateInventoryItem } from '../interfaces/inventory.interface';

export interface InsumoForm {
  name: string;
  quantity: number | null;
  unit: UnitOfMeasure;
  minStock: number | null;
}

export const EMPTY_INSUMO: InsumoForm = { name: '', quantity: null, unit: UnitOfMeasure.G, minStock: 0 };

export const insumoSchema = schema<InsumoForm>((path) => {
  notBlank(path.name, 'El nombre es requerido');
  validate(path.minStock, ({ value, valueOf }) =>
    minimumStockError(value(), valueOf(path.unit) === UnitOfMeasure.UNIDAD),
  );
  validate(path.quantity, ({ value, valueOf }) => {
    const quantity = value();
    if (quantity === null) return { kind: 'required', message: 'La cantidad es requerida' };

    const { valid, messages } = validateInventoryItem(
      InventoryType.INGREDIENT,
      valueOf(path.unit),
      quantity,
    );
    return valid ? null : { kind: 'quantity', message: messages.join('. ') };
  });
});

/** Datos de un formulario ya validado, listos para enviar. */
export function toInventoryRequest({ name, quantity, unit, minStock }: InsumoForm): InventoryRequest {
  return {
    name: name.trim(),
    quantity: quantity!,
    type: InventoryType.INGREDIENT,
    unitOfMeasure: unit,
    minStock: minStock ?? 0,
  };
}
