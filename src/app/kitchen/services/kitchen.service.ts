import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { map, Observable } from 'rxjs';

import { environment } from '@environments/environment';
import { ContentOrder, OrderStatus, RESTOrder } from '@orders/interfaces/order.interface';
import { ServedProductOrder } from '../components/order-card/order-card.component';

const KITCHEN_STATUSES = [OrderStatus.PENDING, OrderStatus.PREPARING, OrderStatus.READY];

@Service()
export class KitchenService {
  private readonly http = inject(HttpClient);
  private readonly ordersUrl = `${environment.API_URL}/orders`;

  /** Todos los pedidos por atender, hasta el máximo del servidor: el orden y los totales no dependen de una página. */
  fetchActiveOrders(): Observable<ContentOrder[]> {
    return this.http
      .post<RESTOrder>(`${this.ordersUrl}/filter-array-status`, KITCHEN_STATUSES, {
        params: { page: 1, limit: 500, sortField: 'createdAt', direction: 'ASC' },
      })
      .pipe(map(({ content }) => content));
  }

  serveProductOrder(served: ServedProductOrder): Observable<unknown> {
    return this.http.patch(`${this.ordersUrl}/product-orders/serve`, served);
  }
}
