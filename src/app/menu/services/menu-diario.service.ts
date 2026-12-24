import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { Observable } from 'rxjs';

import { environment } from '@environments/environment';
import { MenuDiarioItem } from '../interfaces/menu.interface';

@Service()
export class MenuDiarioService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.API_URL}/menu-diario`;

  findToday(): Observable<MenuDiarioItem[]> {
    return this.http.get<MenuDiarioItem[]>(`${this.base}/hoy`);
  }

  saveBulk(items: { productId: number; estimatedPortions: number }[]): Observable<MenuDiarioItem[]> {
    return this.http.post<MenuDiarioItem[]>(`${this.base}/bulk`, items);
  }
}
