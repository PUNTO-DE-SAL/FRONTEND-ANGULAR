import { Component, input } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { TopProduct } from '@reports/interfaces/report.interface';
import { SkeletonComponent } from '@shared/components/skeleton/skeleton.component';

@Component({
  selector: 'app-reports-top-products',
  imports: [SkeletonComponent, DecimalPipe],
  templateUrl: './reports-top-products.component.html',
})
export class ReportsTopProductsComponent {
  products = input<TopProduct[]>([]);
  loading = input<boolean>(false);
}
