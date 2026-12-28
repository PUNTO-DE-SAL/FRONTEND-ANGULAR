import { Component, input, output } from '@angular/core';
import { FieldTree, FormField } from '@angular/forms/signals';
import { RecipeItem } from '../../forms/product.form';

@Component({
  selector: 'app-recipe-section',
  imports: [FormField],
  templateUrl: './recipe-section.component.html',
})
export class RecipeSectionComponent {
  items  = input.required<RecipeItem[]>();
  withoutRecipe = input.required<FieldTree<boolean>>();

  openModal   = output<void>();
  removeItem  = output<number>();
}
