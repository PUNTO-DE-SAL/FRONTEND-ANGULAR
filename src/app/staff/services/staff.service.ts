import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { Observable } from 'rxjs';

import { environment } from '@environments/environment';
import { StaffMember, StaffRequest } from '../interfaces/staff.interface';

@Service()
export class StaffService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.API_URL}/staff`;

  findAll(): Observable<StaffMember[]> {
    return this.http.get<StaffMember[]>(this.url);
  }

  create(request: StaffRequest): Observable<StaffMember> {
    return this.http.post<StaffMember>(this.url, request);
  }

  update(id: number, request: StaffRequest): Observable<StaffMember> {
    return this.http.put<StaffMember>(`${this.url}/${id}`, request);
  }
}
