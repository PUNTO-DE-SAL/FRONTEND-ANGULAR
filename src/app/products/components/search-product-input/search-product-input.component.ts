import { Component, model } from '@angular/core';
import { form, FormField } from '@angular/forms/signals';

@Component({
  selector: 'app-search-product-input',
  imports: [FormField],
  template: `
    <div class="pds-search">
      <span class="pds-search-icon fa-solid fa-magnifying-glass"></span>
      <input
        type="text"
        placeholder="Buscar por productos"
        aria-label="Buscar por productos"
        class="pds-search-input"
        [formField]="field"
      />
    </div>
  `,
})
export class SearchProductInputComponent {
  readonly value = model('');
  protected readonly field = form(this.value);
}
