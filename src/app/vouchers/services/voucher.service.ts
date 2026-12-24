import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { Observable } from 'rxjs';

import { environment } from '@environments/environment';
import { DateRange, dateParams } from '@shared/utils/date-range.utils';
import {
  BillingSettings,
  IssueVoucherRequest,
  RESTVoucher,
  Voucher,
  VoucherStatus,
} from '../interfaces/voucher.interface';

export interface VoucherFilters {
  page: number;
  /** Número del comprobante, o nombre o documento del cliente */
  search: string;
  status: VoucherStatus | null;
  dates: DateRange;
}

@Service()
export class VoucherService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.API_URL}/vouchers`;

  /** Comprobantes que cumplen todos los filtros, los más nuevos primero. */
  fetchVouchers({ page, search, status, dates }: VoucherFilters): Observable<RESTVoucher> {
    return this.http.get<RESTVoucher>(this.url, {
      params: {
        page,
        limit: 10,
        sortField: 'issuedAt',
        direction: 'DESC',
        ...(search && { q: search }),
        ...(status && { status }),
        ...dateParams(dates),
      },
    });
  }

  /** Sin confirmar en Nubefact o rechazados sin reemplazo: requieren que alguien actúe. */
  fetchUnresolved(): Observable<Voucher[]> {
    return this.http.get<Voucher[]>(`${this.url}/unresolved`);
  }

  fetchSettings(): Observable<BillingSettings> {
    return this.http.get<BillingSettings>(`${this.url}/settings`);
  }

  issue(request: IssueVoucherRequest): Observable<Voucher> {
    return this.http.post<Voucher>(this.url, request);
  }

  /** Consulta a SUNAT; si el comprobante nunca llegó a Nubefact, lo vuelve a enviar. */
  refresh(id: number): Observable<Voucher> {
    return this.http.post<Voucher>(`${this.url}/${id}/refresh`, null);
  }

  void(id: number, reason: string): Observable<Voucher> {
    return this.http.post<Voucher>(`${this.url}/${id}/void`, { reason });
  }
}
