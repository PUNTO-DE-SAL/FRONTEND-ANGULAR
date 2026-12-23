import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { Observable } from 'rxjs';

import { environment } from '@environments/environment';
import { CreateVoucherRequest, VoucherType } from '../interfaces/nubefact.interface';
import { RESTVoucher, VoucherResponse } from '../interfaces/voucher.interface';

@Service()
export class VoucherService {
  private readonly http = inject(HttpClient);

  fetchVouchers(page: number): Observable<RESTVoucher> {
    return this.http.get<RESTVoucher>(`${environment.API_URL}/vouchers`, {
      params: { page, limit: 10 },
    });
  }

  createVoucher(voucher: CreateVoucherRequest, type: VoucherType): Observable<VoucherResponse> {
    return this.http.post<VoucherResponse>(`${environment.API_URL}/nubefact/${type}`, voucher);
  }
}
