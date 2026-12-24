import { Component, model } from '@angular/core';
import { form, FormField } from '@angular/forms/signals';

/** Número de mesa escrito, o `null` si está vacío. Quien lo usa decide el retardo. */
@Component({
  selector: 'app-search-table-input',
  imports: [FormField],
  template: `
    <input
      type="number"
      placeholder="N° de mesa"
      aria-label="Buscar por número de mesa"
      class="pds-search-input"
      [formField]="field"
    />
  `,
})
export class SearchInputComponent {
  readonly value = model<number | null>(null);
  protected readonly field = form(this.value);
}
