import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '@environments/environment';
import { DailySale, SalesSummary, TopProduct } from '../interfaces/report.interface';

@Injectable({ providedIn: 'root' })
export class ReportService {
  private http = inject(HttpClient);
  private base = `${environment.API_URL}/reports`;

  getSummary(from: string, to: string): Observable<SalesSummary> {
    return this.http.get<SalesSummary>(`${this.base}/summary`, { params: { from, to } });
  }

  getDailySales(from: string, to: string): Observable<DailySale[]> {
    return this.http.get<DailySale[]>(`${this.base}/daily`, { params: { from, to } });
  }

  getTopProducts(from: string, to: string, limit = 10): Observable<TopProduct[]> {
    return this.http.get<TopProduct[]>(`${this.base}/top-products`, { params: { from, to, limit } });
  }
}
