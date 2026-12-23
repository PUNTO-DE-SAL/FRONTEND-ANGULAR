import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { map, Observable } from 'rxjs';

import { environment } from '@environments/environment';
import { OrderStatus, RESTOrder } from '@orders/interfaces/order.interface';
import { ServedProductOrder } from '../components/order-card/order-card.component';

const KITCHEN_STATUSES = [OrderStatus.PENDING, OrderStatus.PREPARING, OrderStatus.READY];

@Service()
export class KitchenService {
  private readonly http = inject(HttpClient);
  private readonly ordersUrl = `${environment.API_URL}/orders`;

  /** Pide los pedidos más recientes y los devuelve del más antiguo al más nuevo. */
  fetchActiveOrders(page: number): Observable<RESTOrder> {
    return this.http
      .post<RESTOrder>(`${this.ordersUrl}/filter-array-status`, KITCHEN_STATUSES, {
        params: { page, limit: 6, sortField: 'createdAt', direction: 'DESC' },
      })
      .pipe(
        map((response) => ({
          ...response,
          content: [...response.content].sort(
            (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
          ),
        })),
      );
  }

  serveProductOrder(served: ServedProductOrder): Observable<unknown> {
    return this.http.patch(`${this.ordersUrl}/product-orders/serve`, served);
  }
}
