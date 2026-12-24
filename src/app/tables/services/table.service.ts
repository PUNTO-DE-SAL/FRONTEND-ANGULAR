import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { Observable } from 'rxjs';

import { environment } from '@environments/environment';
import { ContentTable, RESTTable, TableRequest, TableStatus } from '../interfaces/table.interface';

@Service()
export class TableService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.API_URL}/tables`;

  fetchTables(page: number, status: TableStatus | null): Observable<RESTTable> {
    return this.http.get<RESTTable>(this.url, {
      params: { page, limit: 8, status: status ?? '' },
    });
  }

  create(table: TableRequest): Observable<ContentTable> {
    return this.http.post<ContentTable>(this.url, table);
  }

  update(id: number, table: TableRequest): Observable<ContentTable> {
    return this.http.put<ContentTable>(`${this.url}/${id}`, table);
  }

  delete(id: number): Observable<string> {
    return this.http.delete(`${this.url}/${id}`, { responseType: 'text' });
  }
}
