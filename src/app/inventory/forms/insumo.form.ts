import { schema, validate } from '@angular/forms/signals';

import { minimumStockError, notBlank } from '@shared/utils/form-rules.utils';
import {
  areUnitsCompatible,
  convertQuantity,
  InventoryItem,
  InventoryRequest,
  InventoryType,
  InventoryUpdate,
  UNIT_OF_MEASURE_SYMBOLS,
  UnitOfMeasure,
  validateInventoryItem,
} from '../interfaces/inventory.interface';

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

/** Al editar se envía lo que cambió; la cantidad, junto a la que se veía, para no pisar las ventas de mientras. */
export function toInventoryUpdate(form: InsumoForm, saved: InventoryItem): InventoryUpdate {
  const { name, type, unitOfMeasure, quantity, minStock } = toInventoryRequest(form);
  // Entre unidades incompatibles nada se puede convertir: vale lo escrito
  const convertible = areUnitsCompatible(saved.unitOfMeasure, unitOfMeasure);
  return {
    name,
    type,
    unitOfMeasure,
    ...((quantity !== saved.quantity || !convertible) && { quantity, previousQuantity: saved.quantity }),
    ...((minStock !== saved.minStock || !convertible) && { minStock }),
  };
}

/** Qué pasará con la cantidad al guardar con otra unidad. */
export function unitChangeHint({ quantity, unit }: InsumoForm, saved: InventoryItem | null): string | null {
  if (!saved || unit === saved.unitOfMeasure) return null;
  const from = UNIT_OF_MEASURE_SYMBOLS[saved.unitOfMeasure];
  const to = UNIT_OF_MEASURE_SYMBOLS[unit];
  if (!areUnitsCompatible(saved.unitOfMeasure, unit)) {
    return `No se puede convertir de ${from} a ${to}: escribe la cantidad y el mínimo en ${to}.`;
  }
  return quantity === saved.quantity
    ? `Al guardar, ${quantity} ${from} pasarán a ser ${convertQuantity(saved.quantity, saved.unitOfMeasure, unit)} ${to}.`
    : `La cantidad escrita se guardará en ${to}.`;
}
