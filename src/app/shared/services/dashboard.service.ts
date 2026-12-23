import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { catchError, forkJoin, map, Observable, of, throwError } from 'rxjs';

import { environment } from '@environments/environment';
import { ContentOrder, OrderStatus, RESTOrder } from '@src/app/orders/interfaces/order.interface';
import { RESTTable, TableStatus } from '@src/app/tables/interfaces/table.interface';
import { ContentPayment, RESTPayment } from '@src/app/payments/interfaces/payments.inteface';

export interface DashboardStats {
  activeOrders:      ContentOrder[];
  recentOrders:      ContentOrder[];
  tables:            RESTTable;
  todayPayments:     ContentPayment[];
  ordersByStatus:    Record<OrderStatus, number>;
  todayRevenue:      number;
  occupiedTables:    number;
  totalTables:       number;
  completedToday:    number;
}

/** Un rol sin permiso ve esa sección vacía; cualquier otro fallo se muestra en vez de parecer un cero. */
function emptyIfForbidden<T>(empty: T) {
  return (error: unknown): Observable<T> =>
    error instanceof HttpErrorResponse && error.status === 403 ? of(empty) : throwError(() => error);
}

@Service()
export class DashboardService {
  private http = inject(HttpClient);
  private api  = environment.API_URL;

  /** Carga todos los datos del dashboard en una sola llamada paralela. */
  loadAll(): Observable<DashboardStats> {
    return forkJoin({
      activeOrders:  this.fetchActiveOrders(),
      recentOrders:  this.fetchRecentOrders(),
      tables:        this.fetchTables(),
      recentPayments: this.fetchRecentPayments(),
    }).pipe(
      map(({ activeOrders, recentOrders, tables, recentPayments }) => {
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        const completedToday = recentOrders.filter(o => {
          const created = new Date(o.createdAt);
          return (
            o.orderStatus === OrderStatus.COMPLETED &&
            created >= today
          );
        }).length;

        const todayPayments = recentPayments.filter(
          p => p.paidAt && new Date(p.paidAt) >= today
        );
        const todayRevenue = todayPayments
          .reduce((sum, p) => sum + (p.amount / 100), 0); // amount viene en céntimos

        const occupiedTables = tables.content.filter(
          t => t.status === TableStatus.OCCUPIED
        ).length;

        const ordersByStatus = recentOrders.reduce((acc, o) => {
          acc[o.orderStatus] = (acc[o.orderStatus] ?? 0) + 1;
          return acc;
        }, {} as Record<OrderStatus, number>);

        // Asegurar que todos los estados estén presentes
        for (const s of Object.values(OrderStatus)) {
          if (!(s in ordersByStatus)) ordersByStatus[s] = 0;
        }

        return {
          activeOrders,
          recentOrders,
          tables,
          todayPayments,
          ordersByStatus,
          todayRevenue,
          occupiedTables,
          totalTables: tables.totalElements,
          completedToday,
        } satisfies DashboardStats;
      })
    );
  }

  /** Pedidos activos: PENDING + PREPARING + READY */
  private fetchActiveOrders(): Observable<ContentOrder[]> {
    const statuses = [OrderStatus.PENDING, OrderStatus.PREPARING, OrderStatus.READY];
    return this.http
      .post<RESTOrder>(
        `${this.api}/orders/filter-array-status`,
        statuses,
        { params: { page: 1, limit: 50, direction: 'ASC', sortField: 'createdAt' } }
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
  private fetchTables(): Observable<RESTTable> {
    return this.http
      .get<RESTTable>(`${this.api}/tables`, { params: { page: 1, limit: 50 } })
      .pipe(catchError(emptyIfForbidden({ content: [], totalPages: 0, totalElements: 0, size: 0, page: 1, empty: true })));
  }

  /** Pagos cobrados más recientes, para calcular ingresos del día */
  private fetchRecentPayments(): Observable<ContentPayment[]> {
    return this.http
      .get<RESTPayment>(`${this.api}/payments`, {
        params: { page: 1, limit: 100, status: 'paid', sortField: 'paidAt', direction: 'DESC' },
      })
      .pipe(
        map(r => r.content ?? []),
        catchError(emptyIfForbidden([]))
      );
  }
}
