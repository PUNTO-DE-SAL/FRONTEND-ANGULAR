import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { map, Observable } from 'rxjs';

import { environment } from '@environments/environment';
import { DateRange, dateParams } from '@shared/utils/date-range.utils';
import {
  ContentOrder,
  OPEN_STATUSES,
  OrderStatus,
  RequestOrder,
  RESTOrder,
  UUID,
} from '../interfaces/order.interface';

/** Estados que se muestran en la caja cuando no hay filtro: todos menos los cancelados. */
const CASHIER_STATUSES = [...OPEN_STATUSES, OrderStatus.PAID];

const NEWEST_FIRST = { sortField: 'createdAt', direction: 'DESC' };

interface PageOptions {
  page: number;
  limit: number;
}

export interface OrderFilters {
  /** `null`: todos menos los cancelados */
  status: OrderStatus | null;
  tableNumber: number | null;
  dates: DateRange;
}

@Service()
export class OrderService {
  private readonly http = inject(HttpClient);
  private readonly ordersUrl = `${environment.API_URL}/orders`;

  /** Pedidos que cumplen todos los filtros, los más nuevos primero. */
  fetchOrders({ status, tableNumber, dates }: OrderFilters, options: PageOptions): Observable<RESTOrder> {
    return this.http.get<RESTOrder>(this.ordersUrl, {
      params: {
        ...options,
        ...NEWEST_FIRST,
        status: status ?? CASHIER_STATUSES.join(),
        ...(tableNumber && { tableNumber }),
        ...dateParams(dates),
      },
    });
  }

  fetchByTableNumber(number: number, options: PageOptions): Observable<RESTOrder> {
    return this.http.get<RESTOrder>(`${this.ordersUrl}/by-table-number/${number}`, {
      params: { ...options, ...NEWEST_FIRST },
    });
  }

  /** Pedidos abiertos de las mesas indicadas, los más nuevos primero. */
  fetchActiveByTables(tableIds: number[]): Observable<ContentOrder[]> {
    return this.http
      .post<RESTOrder>(
        `${this.ordersUrl}/filter-by-tables-and-status`,
        { tableIds, orderStatus: OPEN_STATUSES },
        { params: { page: 1, limit: 100, ...NEWEST_FIRST } },
      )
      .pipe(map(({ content }) => content ?? []));
  }

  /** Pedidos para llevar sin cerrar, los más nuevos primero. */
  fetchOpenTakeaway(): Observable<ContentOrder[]> {
    return this.http
      .get<RESTOrder>(this.ordersUrl, {
        params: { page: 1, limit: 100, ...NEWEST_FIRST, takeaway: true, status: OPEN_STATUSES.join() },
      })
      .pipe(map(({ content }) => content ?? []));
  }

  createOrder(order: RequestOrder): Observable<ContentOrder> {
    return this.http.post<ContentOrder>(`${this.ordersUrl}/create`, order);
  }

  updateOrder(id: UUID, order: RequestOrder): Observable<ContentOrder> {
    return this.http.put<ContentOrder>(`${this.ordersUrl}/${id}`, order);
  }

  updateOrderStatus(orderId: UUID, status: OrderStatus): Observable<unknown> {
    return this.http.patch(`${this.ordersUrl}/status`, { status, orderId });
  }

  cancelOrder(orderId: UUID, reason: string): Observable<unknown> {
    return this.http.patch(`${this.ordersUrl}/status`, {
      status: OrderStatus.CANCELLED,
      orderId,
      reason,
    });
  }
}
