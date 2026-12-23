import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { map, Observable } from 'rxjs';

import { environment } from '@environments/environment';
import {
  ContentOrder,
  OrderStatus,
  RequestOrder,
  RESTOrder,
  UUID,
} from '../interfaces/order.interface';

/** Estados que se muestran en la caja cuando no hay filtro: todos menos los cancelados. */
const CASHIER_STATUSES = [
  OrderStatus.COMPLETED,
  OrderStatus.PENDING,
  OrderStatus.PREPARING,
  OrderStatus.READY,
  OrderStatus.PAID,
];

const ACTIVE_STATUSES = [OrderStatus.PENDING, OrderStatus.PREPARING, OrderStatus.READY];

const NEWEST_FIRST = { sortField: 'createdAt', direction: 'DESC' };

interface PageOptions {
  page: number;
  limit: number;
}

@Service()
export class OrderService {
  private readonly http = inject(HttpClient);
  private readonly ordersUrl = `${environment.API_URL}/orders`;

  /** Pedidos de todas las mesas, los más nuevos primero. */
  fetchOrders(status: OrderStatus | null, options: PageOptions): Observable<RESTOrder> {
    const params = { ...options, ...NEWEST_FIRST };
    return status
      ? this.http.get<RESTOrder>(this.ordersUrl, { params: { ...params, status } })
      : this.http.post<RESTOrder>(`${this.ordersUrl}/filter-array-status`, CASHIER_STATUSES, {
          params,
        });
  }

  fetchByTable(tableId: number, options: PageOptions): Observable<RESTOrder> {
    return this.http.get<RESTOrder>(`${this.ordersUrl}/by-tableId/${tableId}`, {
      params: { ...options, ...NEWEST_FIRST },
    });
  }

  /** Pedidos en curso de las mesas indicadas. */
  fetchActiveByTables(tableIds: number[]): Observable<ContentOrder[]> {
    return this.http
      .post<RESTOrder>(
        `${this.ordersUrl}/filter-by-tables-and-status`,
        { tableIds, orderStatus: ACTIVE_STATUSES },
        { params: { page: 1, limit: 8, direction: 'DESC' } },
      )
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
}
