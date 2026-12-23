import { Component, input, ChangeDetectionStrategy } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { SalesSummary } from '@reports/interfaces/report.interface';

@Component({
  selector: 'app-reports-kpi-cards',
  standalone: true,
  imports: [DecimalPipe],
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './reports-kpi-cards.component.html',
})
export class ReportsKpiCardsComponent {
  summary = input<SalesSummary | null>(null);
  loading = input<boolean>(false);
}
