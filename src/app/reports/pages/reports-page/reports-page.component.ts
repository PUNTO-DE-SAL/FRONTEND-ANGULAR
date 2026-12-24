import { Component, computed, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';

import { ReportService } from '@reports/services/report.service';
import { DailySale, SalesSummary, TopProduct } from '@reports/interfaces/report.interface';
import { valueOr } from '@shared/utils/resource.utils';
import { LoadErrorComponent } from '@shared/components/load-error/load-error.component';
import { PageHeaderComponent } from '@shared/components/page-header/page-header.component';
import { ReportsFilterComponent, DateRange } from '@reports/components/reports-filter/reports-filter.component';
import { ReportsKpiCardsComponent } from '@reports/components/reports-kpi-cards/reports-kpi-cards.component';
import { ReportsDailySalesComponent } from '@reports/components/reports-daily-sales/reports-daily-sales.component';
import { ReportsTopProductsComponent } from '@reports/components/reports-top-products/reports-top-products.component';

@Component({
  selector: 'app-reports-page',
  imports: [
    LoadErrorComponent,
    PageHeaderComponent,
    ReportsFilterComponent,
    ReportsKpiCardsComponent,
    ReportsDailySalesComponent,
    ReportsTopProductsComponent,
  ],
  templateUrl: './reports-page.component.html',
})
export default class ReportsPageComponent {
  private reportService = inject(ReportService);

  private today      = new Date();
  appliedFrom        = signal(this.daysAgo(6));
  appliedTo          = signal(this.formatDate(this.today));

  summaryResource = rxResource({
    params: () => ({ from: this.appliedFrom(), to: this.appliedTo() }),
    stream: ({ params }) => this.reportService.getSummary(params.from, params.to),
  });

  dailyResource = rxResource({
    params: () => ({ from: this.appliedFrom(), to: this.appliedTo() }),
    stream: ({ params }) => this.reportService.getDailySales(params.from, params.to),
  });

  topProductsResource = rxResource({
    params: () => ({ from: this.appliedFrom(), to: this.appliedTo() }),
    stream: ({ params }) => this.reportService.getTopProducts(params.from, params.to, 10),
  });

  summary     = computed(() => valueOr<SalesSummary | null>(this.summaryResource, null));
  dailySales  = computed(() => valueOr<DailySale[]>(this.dailyResource, []));
  topProducts = computed(() => valueOr<TopProduct[]>(this.topProductsResource, []));

  onFilterApply({ from, to }: DateRange) {
    this.appliedFrom.set(from);
    this.appliedTo.set(to);
  }

  private daysAgo(n: number): string {
    const d = new Date(this.today);
    d.setDate(d.getDate() - n);
    return this.formatDate(d);
  }

  private formatDate(d: Date): string {
    return d.toISOString().split('T')[0];
  }
}
