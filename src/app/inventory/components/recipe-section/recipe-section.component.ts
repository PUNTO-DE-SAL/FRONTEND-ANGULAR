import { Component, input, output, ChangeDetectionStrategy } from '@angular/core';
import { RecipeItem } from '../recipe-modal/recipe-modal.component';

@Component({
  selector: 'app-recipe-section',
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './recipe-section.component.html',
})
export class RecipeSectionComponent {
  items  = input.required<RecipeItem[]>();

  openModal   = output<void>();
  removeItem  = output<number>();
}
