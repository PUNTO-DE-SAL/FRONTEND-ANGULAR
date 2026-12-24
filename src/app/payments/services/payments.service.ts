import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { catchError, Observable, of } from 'rxjs';

import { environment } from '@environments/environment';
import { DateRange, dateParams } from '@shared/utils/date-range.utils';
import {
  ContentPayment,
  CreateManualPaymentRequest,
  DirectWallet,
  PaymentType,
  RESTPayment,
  WalletQr,
} from '../interfaces/payments.inteface';

export interface PaymentFilters {
  page: number;
  status: string | null;
  paymentType: PaymentType | null;
  /** Solo los pagados sin comprobante vigente */
  withoutVoucher: boolean;
  /** ID del pago, o nombre o documento del cliente */
  search: string;
  tableNumber: number | null;
  dates: DateRange;
}

@Service()
export class PaymentsService {
  private readonly http = inject(HttpClient);
  private readonly paymentsUrl = `${environment.API_URL}/payments`;

  /** Pagos que cumplen todos los filtros, los más nuevos primero. */
  fetchPayments(filters: PaymentFilters): Observable<RESTPayment> {
    const { page, status, paymentType, withoutVoucher, search, tableNumber, dates } = filters;
    return this.http.get<RESTPayment>(this.paymentsUrl, {
      params: {
        page,
        limit: 10,
        sortField: 'createdAt',
        direction: 'DESC',
        ...(status && { status }),
        ...(paymentType && { paymentType }),
        ...(withoutVoucher && { withoutVoucher }),
        ...(search && { q: search }),
        ...(tableNumber && { tableNumber }),
        ...dateParams(dates),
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

  /** Registra un cobro que el cajero ya recibió (efectivo o Yape o Plin directo). */
  createManualPayment(payment: CreateManualPaymentRequest): Observable<ContentPayment> {
    return this.http.post<ContentPayment>(this.paymentsUrl, payment);
  }

  getWalletQr(type: DirectWallet): Observable<WalletQr> {
    return this.http.get<WalletQr>(`${this.paymentsUrl}/wallet-qr/${type}`);
  }

  saveWalletQr(type: DirectWallet, image: string): Observable<WalletQr> {
    return this.http.put<WalletQr>(`${this.paymentsUrl}/wallet-qr/${type}`, { image });
  }
}
