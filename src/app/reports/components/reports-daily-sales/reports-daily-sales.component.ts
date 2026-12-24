import { Component, computed, input } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { DailySale } from '@reports/interfaces/report.interface';
import { SkeletonComponent } from '@shared/components/skeleton/skeleton.component';

@Component({
  selector: 'app-reports-daily-sales',
  imports: [SkeletonComponent, DatePipe, DecimalPipe],
  templateUrl: './reports-daily-sales.component.html',
})
export class ReportsDailySalesComponent {
  sales = input<DailySale[]>([]);
  loading = input<boolean>(false);

  maxRevenue = computed(() =>
    Math.max(...this.sales().map((d) => Number(d.revenue)), 1),
  );

  barPercent(rev: number): number {
    return Math.round((Number(rev) / this.maxRevenue()) * 100);
  }
}
