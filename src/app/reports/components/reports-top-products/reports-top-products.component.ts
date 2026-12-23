import { Component, input, ChangeDetectionStrategy } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { TopProduct } from '@reports/interfaces/report.interface';

@Component({
  selector: 'app-reports-top-products',
  standalone: true,
  imports: [DecimalPipe],
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './reports-top-products.component.html',
})
export class ReportsTopProductsComponent {
  products = input<TopProduct[]>([]);
  loading = input<boolean>(false);
}
