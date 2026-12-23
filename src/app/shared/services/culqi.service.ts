import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import {
  CreateCulqiOrder,
  RESTCulqiOrder,
} from '../interfaces/culqi.interface';
import { environment } from '@src/environments/environment';
import { catchError, throwError } from 'rxjs';

@Injectable({
  providedIn: 'root',
})
export class CulqiService {
  private http = inject(HttpClient);

  /** Si el pedido ya tiene un QR vigente, el backend devuelve ese mismo. */
  createCulqiOrder(order: CreateCulqiOrder) {
    return this.http
      .post<RESTCulqiOrder>(
        `${environment.API_URL}/payments/culqi/createOrder`,
        order
      )
      .pipe(
        catchError((error) => {
          console.error('Error creating Culqi order:', error);
          return throwError(
            () =>
              new Error(
                error.error?.message ?? 'No se pudo generar el código de pago'
              )
          );
        })
      );
  }
}
