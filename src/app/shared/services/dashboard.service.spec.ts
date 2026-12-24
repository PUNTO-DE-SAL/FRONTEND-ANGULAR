import { provideHttpClient, withXhr } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';

import { DashboardService } from './dashboard.service';

describe('DashboardService', () => {
  const load = async (sales: object | 403) => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(withXhr()), provideHttpClientTesting()] });
    const http = TestBed.inject(HttpTestingController);
    const stats = firstValueFrom(TestBed.inject(DashboardService).loadAll());
    http.expectOne((r) => r.url.endsWith('/orders/filter-array-status')).flush({
      content: [{ orderStatus: 'DELIVERED', totalPrice: 12 }, { orderStatus: 'PENDING', totalPrice: 5 }],
    });
    for (const request of http.match((r) => r.url.endsWith('/orders'))) {
      request.flush({ content: [], totalElements: request.request.params.get('status') === 'PAID' ? 126 : 2 });
    }
    http.expectOne((r) => r.url.endsWith('/tables')).flush({ content: [], totalElements: 0 });
    const summary = http.expectOne((r) => r.url.endsWith('/reports/summary'));
    if (sales === 403) summary.flush({}, { status: 403, statusText: 'Forbidden' });
    else summary.flush(sales);
    return stats;
  };

  it('toma los ingresos de hoy del servidor, sin límite de pagos', async () => {
    const stats = await load({ totalRevenue: 1890, totalOrders: 126 });
    expect(stats.todaySales).toMatchObject({ totalRevenue: 1890, totalOrders: 126 });
    expect(stats.ordersByStatus).toMatchObject({ PENDING: 1, DELIVERED: 1, PAID: 126, CANCELLED: 2, READY: 0 });
    expect(stats.unpaidTotal).toBe(12);
  });

  it('sin permiso no inventa un cero', async () => {
    expect((await load(403)).todaySales).toBeNull();
  });
});
