import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '@environments/environment';
import { CreateSeparacionRequest, Separacion, SeparacionStatus } from '../interfaces/separacion.interface';

@Service()
export class SeparacionService {
  private http = inject(HttpClient);
  private base = `${environment.API_URL}/separaciones`;

  findToday(): Observable<Separacion[]> {
    return this.http.get<Separacion[]>(`${this.base}/hoy`);
  }

  create(dto: CreateSeparacionRequest): Observable<Separacion> {
    return this.http.post<Separacion>(this.base, dto);
  }

  changeStatus(id: number, status: SeparacionStatus): Observable<Separacion> {
    return this.http.patch<Separacion>(`${this.base}/${id}/estado`, { status });
  }

  cancel(id: number): Observable<string> {
    return this.http.patch(`${this.base}/${id}/cancelar`, {}, { responseType: 'text' });
  }
}
