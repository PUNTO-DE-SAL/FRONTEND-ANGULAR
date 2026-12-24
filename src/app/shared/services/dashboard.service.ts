import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { catchError, forkJoin, map, Observable, of, throwError } from 'rxjs';

import { environment } from '@environments/environment';
import { ContentOrder, OPEN_STATUSES, OrderStatus, RESTOrder } from '@src/app/orders/interfaces/order.interface';
import { RESTTable, TableStatus } from '@src/app/tables/interfaces/table.interface';
import { SalesSummary } from '@reports/interfaces/report.interface';
import { ReportService } from '@reports/services/report.service';
import { daysAgo } from '../utils/date-range.utils';

export interface DashboardStats {
  activeOrders:      ContentOrder[];
  recentOrders:      ContentOrder[];
  /** `null` si el rol no puede verlas. */
  tables:            RESTTable | null;
  /** Ventas cobradas hoy; `null` si el rol no puede verlas. */
  todaySales:        SalesSummary | null;
  ordersByStatus:    Record<OrderStatus, number>;
  occupiedTables:    number;
  totalTables:       number;
  unpaidOrders:      number;
  unpaidTotal:       number;
}

/** Un rol sin permiso no ve esa sección; cualquier otro fallo se muestra en vez de parecer un cero. */
function emptyIfForbidden<T>(empty: T) {
  return (error: unknown): Observable<T> =>
    error instanceof HttpErrorResponse && error.status === 403 ? of(empty) : throwError(() => error);
}

@Service()
export class DashboardService {
  private http = inject(HttpClient);
  private reports = inject(ReportService);
  private api  = environment.API_URL;

  /** Carga todos los datos del dashboard en una sola llamada paralela. */
  loadAll(): Observable<DashboardStats> {
    return forkJoin({
      activeOrders:  this.fetchActiveOrders(),
      recentOrders:  this.fetchRecentOrders(),
      tables:        this.fetchTables(),
      todaySales:    this.fetchTodaySales(),
      paidToday:      this.countToday(OrderStatus.PAID),
      cancelledToday: this.countToday(OrderStatus.CANCELLED),
    }).pipe(
      map(({ activeOrders, recentOrders, tables, todaySales, paidToday, cancelledToday }) => {
        const unpaid = activeOrders.filter(o => o.orderStatus === OrderStatus.DELIVERED);

        const occupiedTables = tables?.content.filter(
          t => t.status === TableStatus.OCCUPIED
        ).length ?? 0;

        // Los abiertos, sean del día que sean, y los que se cerraron de los pedidos de hoy
        const ordersByStatus = { [OrderStatus.PAID]: paidToday, [OrderStatus.CANCELLED]: cancelledToday } as Record<OrderStatus, number>;
        for (const status of OPEN_STATUSES) {
          ordersByStatus[status] = activeOrders.filter(o => o.orderStatus === status).length;
        }

        return {
          activeOrders,
          recentOrders,
          tables,
          todaySales,
          ordersByStatus,
          occupiedTables,
          totalTables: tables?.totalElements ?? 0,
          unpaidOrders: unpaid.length,
          unpaidTotal: unpaid.reduce((sum, o) => sum + o.totalPrice, 0),
        } satisfies DashboardStats;
      })
    );
  }

  /** Pedidos sin cerrar */
  private fetchActiveOrders(): Observable<ContentOrder[]> {
    return this.http
      .post<RESTOrder>(
        `${this.api}/orders/filter-array-status`,
        OPEN_STATUSES,
        { params: { page: 1, limit: 100, direction: 'ASC', sortField: 'createdAt' } }
      )
      .pipe(
        map(r => r.content ?? []),
        catchError(emptyIfForbidden([]))
      );
  }

  /** Últimas 10 órdenes (cualquier estado) para el feed de actividad */
  private fetchRecentOrders(): Observable<ContentOrder[]> {
    return this.http
      .get<RESTOrder>(`${this.api}/orders`, {
        params: { page: 1, limit: 10, direction: 'DESC', sortField: 'createdAt' },
      })
      .pipe(
        map(r => r.content ?? []),
        catchError(emptyIfForbidden([]))
      );
  }

  /** Todas las mesas */
  private fetchTables(): Observable<RESTTable | null> {
    return this.http
      .get<RESTTable>(`${this.api}/tables`, { params: { page: 1, limit: 50 } })
      .pipe(catchError(emptyIfForbidden(null)));
  }

  private fetchTodaySales(): Observable<SalesSummary | null> {
    const today = daysAgo(0);
    return this.reports.getSummary(today, today).pipe(catchError(emptyIfForbidden(null)));
  }

  /** Cuántos pedidos de hoy terminaron en este estado. */
  private countToday(status: OrderStatus): Observable<number> {
    return this.http
      .get<RESTOrder>(`${this.api}/orders`, { params: { page: 1, limit: 1, status, from: daysAgo(0) } })
      .pipe(
        map(r => r.totalElements),
        catchError(emptyIfForbidden(0))
      );
  }
}
