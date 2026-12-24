import { Component, input } from '@angular/core';
import { FieldTree, FormField } from '@angular/forms/signals';

import { FieldErrorComponent } from '@shared/components/field-error/field-error.component';

@Component({
  selector: 'app-stock-section',
  imports: [FormField, FieldErrorComponent],
  templateUrl: './stock-section.component.html',
})
export class StockSectionComponent {
  readonly quantity = input.required<FieldTree<number | null>>();
  readonly minStock = input.required<FieldTree<number | null>>();
  /** Si true, el label dice "Cantidad inicial"; si false, "Cantidad actual". */
  readonly isNew = input(false);
  /** Nombre del tipo (Bebidas, Descartables…) para el hint. */
  readonly typeName = input('');
  /** Si false, muestra un aviso de que no hay inventario asociado. */
  readonly hasInventory = input(true);
}
