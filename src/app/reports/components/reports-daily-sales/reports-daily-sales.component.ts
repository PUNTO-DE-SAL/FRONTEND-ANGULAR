import { Component, computed, input, ChangeDetectionStrategy } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { DailySale } from '@reports/interfaces/report.interface';

@Component({
  selector: 'app-reports-daily-sales',
  standalone: true,
  imports: [DatePipe, DecimalPipe],
  changeDetection: ChangeDetectionStrategy.Eager,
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
