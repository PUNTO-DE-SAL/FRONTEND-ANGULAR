import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { Observable } from 'rxjs';

import { environment } from '@environments/environment';
import { CreateCulqiOrder, RESTCulqiOrder } from '../interfaces/culqi.interface';

@Service()
export class CulqiService {
  private readonly http = inject(HttpClient);

  /** Si el pedido ya tiene un QR vigente, el backend devuelve ese mismo. */
  createCulqiOrder(order: CreateCulqiOrder): Observable<RESTCulqiOrder> {
    return this.http.post<RESTCulqiOrder>(
      `${environment.API_URL}/payments/culqi/createOrder`,
      order,
    );
  }
}
