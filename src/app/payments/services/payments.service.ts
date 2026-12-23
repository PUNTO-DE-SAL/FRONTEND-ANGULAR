import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { catchError, Observable, of } from 'rxjs';

import { environment } from '@environments/environment';
import {
  ContentPayment,
  CreateCashPaymentRequest,
  PaymentType,
  RESTPayment,
} from '../interfaces/payments.inteface';

export interface PaymentFilters {
  page: number;
  status: string | null;
  paymentType: PaymentType | null;
}

@Service()
export class PaymentsService {
  private readonly http = inject(HttpClient);
  private readonly paymentsUrl = `${environment.API_URL}/payments`;

  fetchPayments({ page, status, paymentType }: PaymentFilters): Observable<RESTPayment> {
    return this.http.get<RESTPayment>(this.paymentsUrl, {
      params: {
        page,
        limit: 10,
        sortField: 'createdAt',
        direction: 'DESC',
        ...(status && { status }),
        ...(paymentType && { paymentType }),
      },
    });
  }

  fetchPaymentById(id: number): Observable<ContentPayment> {
    return this.http.get<ContentPayment>(`${this.paymentsUrl}/${id}`);
  }

  /** Busca el pago asociado a una orden. Retorna null si no existe (404). */
  getPaymentByOrderId(orderId: string): Observable<ContentPayment | null> {
    return this.http
      .get<ContentPayment>(`${this.paymentsUrl}/by-order/${orderId}`)
      .pipe(catchError(() => of(null)));
  }

  createCashPayment(payment: CreateCashPaymentRequest): Observable<ContentPayment> {
    return this.http.post<ContentPayment>(this.paymentsUrl, payment);
  }
}
