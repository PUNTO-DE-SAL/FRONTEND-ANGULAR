import { InventoryItem, UnitOfMeasure } from '../interfaces/inventory.interface';
import { InsumoForm, toInventoryUpdate, unitChangeHint } from './insumo.form';
import { roundRecipe } from './product.form';

const saved = { id: 1, name: 'Pollo', quantity: 20, minStock: 5, unitOfMeasure: UnitOfMeasure.KG } as InventoryItem;
const form = (changes: Partial<InsumoForm> = {}): InsumoForm => ({
  name: 'Pollo', quantity: 20, unit: UnitOfMeasure.KG, minStock: 5, ...changes,
});

describe('Edición de insumos', () => {
  it('no envía la cantidad si no se cambió: pudo haber ventas mientras se editaba', () => {
    const update = toInventoryUpdate(form({ name: 'Pollo entero' }), saved);
    expect(update).toMatchObject({ name: 'Pollo entero' });
    expect(update).not.toHaveProperty('quantity');
    expect(update).not.toHaveProperty('minStock');
  });

  it('envía la cantidad junto a la que se veía, también 0', () => {
    expect(toInventoryUpdate(form({ quantity: 0 }), saved)).toMatchObject({ quantity: 0, previousQuantity: 20 });
  });

  it('avisa qué pasa al cambiar de unidad', () => {
    expect(unitChangeHint(form(), saved)).toBeNull();
    expect(unitChangeHint(form({ unit: UnitOfMeasure.G }), saved)).toContain('20000');
    expect(toInventoryUpdate(form({ unit: UnitOfMeasure.G }), saved)).not.toHaveProperty('quantity');
    expect(unitChangeHint(form({ unit: UnitOfMeasure.UNIDAD }), saved)).toContain('No se puede convertir');
    expect(toInventoryUpdate(form({ unit: UnitOfMeasure.UNIDAD }), saved)).toMatchObject({ quantity: 20, minStock: 5 });
  });

  it('conserva las milésimas de una receta', () => {
    expect(roundRecipe(0.005)).toBe(0.005);
    expect(roundRecipe(0.1 + 0.2)).toBe(0.3);
  });
});
