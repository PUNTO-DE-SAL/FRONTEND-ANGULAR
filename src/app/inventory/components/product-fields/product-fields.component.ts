import { Component, input, output } from '@angular/core';
import { FieldTree, FormField } from '@angular/forms/signals';

import { ProductType } from '@products/interfaces/product.type';
import { FieldErrorComponent } from '@shared/components/field-error/field-error.component';
import { ProductForm } from '../../forms/product.form';

@Component({
  selector: 'app-product-fields',
  host: { class: 'block' },
  imports: [FormField, FieldErrorComponent],
  templateUrl: './product-fields.component.html',
})
export class ProductFieldsComponent {
  readonly fields = input.required<FieldTree<ProductForm>>();
  readonly productTypes = input.required<ProductType[]>();
  readonly categoryChangeWarning = input<string | null>(null);

  readonly typeChange = output<void>();
}
