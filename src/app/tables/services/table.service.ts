import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { Observable } from 'rxjs';

import { environment } from '@environments/environment';
import { RESTTable, TableStatus } from '../interfaces/table.interface';

@Service()
export class TableService {
  private readonly http = inject(HttpClient);

  fetchTables(page: number, status: TableStatus | null): Observable<RESTTable> {
    return this.http.get<RESTTable>(`${environment.API_URL}/tables`, {
      params: { page, limit: 8, status: status ?? '' },
    });
  }
}
