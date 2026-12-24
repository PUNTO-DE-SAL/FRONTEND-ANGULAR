import { Component, computed, input } from '@angular/core';
import { FieldTree, FormField } from '@angular/forms/signals';

import { FieldErrorComponent } from '@shared/components/field-error/field-error.component';
import { InsumoForm, unitChangeHint } from '../../forms/insumo.form';
import {
  ALLOWED_UNITS_BY_TYPE,
  InventoryItem,
  InventoryType,
  UNIT_OF_MEASURE_LABELS,
  UnitOfMeasure,
} from '../../interfaces/inventory.interface';

@Component({
  selector: 'app-insumo-fields',
  host: { class: 'block' },
  imports: [FormField, FieldErrorComponent],
  templateUrl: './insumo-fields.component.html',
})
export class InsumoFieldsComponent {
  readonly fields = input.required<FieldTree<InsumoForm>>();
  /** El insumo que se edita, para avisar qué pasa al cambiar su unidad. */
  readonly saved = input<InventoryItem | null>(null);

  protected readonly unitHint = computed(() => unitChangeHint(this.fields()().value(), this.saved()));

  protected readonly unitLabels = UNIT_OF_MEASURE_LABELS;
  protected readonly allowedUnits = ALLOWED_UNITS_BY_TYPE[InventoryType.INGREDIENT];

  private readonly isWhole = computed(() => this.fields().unit().value() === UnitOfMeasure.UNIDAD);
  protected readonly quantityStep = computed(() => (this.isWhole() ? '1' : '0.1'));

  /** Las unidades solo admiten enteros: se ajusta lo que ya estaba escrito. */
  protected onUnitChange() {
    if (!this.isWhole()) return;
    for (const field of [this.fields().quantity, this.fields().minStock]) {
      field().value.update((value) => (value === null ? null : Math.round(value)));
    }
  }
}
