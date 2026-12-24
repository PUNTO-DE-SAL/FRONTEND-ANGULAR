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
import { daysAgo } from '@shared/utils/date-range.utils';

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

  appliedFrom        = signal(daysAgo(6));
  appliedTo          = signal(daysAgo(0));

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
}
