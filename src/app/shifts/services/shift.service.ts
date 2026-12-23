import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '@environments/environment';
import { CloseShiftRequest, OpenShiftRequest, RESTShift, Shift } from '../interfaces/shift.interface';

@Injectable({ providedIn: 'root' })
export class ShiftService {
  private http = inject(HttpClient);
  private base = `${environment.API_URL}/shifts`;

  openShift(dto: OpenShiftRequest): Observable<Shift> {
    return this.http.post<Shift>(`${this.base}/open`, dto);
  }

  closeShift(id: number, dto: CloseShiftRequest): Observable<Shift> {
    return this.http.patch<Shift>(`${this.base}/${id}/close`, dto);
  }

  getCurrentShift(): Observable<Shift | null> {
    return this.http.get<Shift | null>(`${this.base}/current`);
  }

  getShifts(page = 1, limit = 10): Observable<RESTShift> {
    return this.http.get<RESTShift>(this.base, { params: { page, limit } });
  }
}
