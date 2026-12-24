import { TitleCasePipe } from '@angular/common';
import { Component, input, model } from '@angular/core';

import { ProductType } from '@products/interfaces/product.type';

@Component({
  selector: 'app-order-product-tabs',
  imports: [TitleCasePipe],
  templateUrl: './order-product-tabs.component.html',
})
export class OrderProductTabsComponent {
  readonly productCategories = input.required<ProductType[]>();
  readonly selectedCategory = model<ProductType | null>(null);
}
