import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { Observable } from 'rxjs';

import { environment } from '@environments/environment';
import {
  InventoryItem,
  InventoryRequest,
  InventoryResponse,
  InventoryType,
  InventoryUpdate,
  PaginatedInventoryResponse,
  ProductInventoryResponse,
} from '../interfaces/inventory.interface';

export interface PaginationParams {
  page?: number;
  limit?: number;
}

@Service()
export class InventoryService {
  private readonly http = inject(HttpClient);
  private readonly inventoryUrl = `${environment.API_URL}/inventory`;

  create(request: InventoryRequest): Observable<InventoryResponse> {
    return this.http.post<InventoryResponse>(this.inventoryUrl, request);
  }

  getById(id: number): Observable<InventoryItem> {
    return this.http.get<InventoryItem>(`${this.inventoryUrl}/${id}`);
  }

  findAll(
    { page = 1, limit = 20 }: PaginationParams = {},
    type?: InventoryType,
  ): Observable<PaginatedInventoryResponse> {
    return this.http.get<PaginatedInventoryResponse>(this.inventoryUrl, {
      params: { page, limit, ...(type && { type }) },
    });
  }

  /** Lo que llegó a su stock mínimo o se agotó. */
  findLowStock(): Observable<InventoryResponse[]> {
    return this.http.get<InventoryResponse[]>(`${this.inventoryUrl}/low-stock`);
  }

  update(id: number, request: InventoryUpdate): Observable<InventoryResponse> {
    return this.http.put<InventoryResponse>(`${this.inventoryUrl}/${id}`, request);
  }

  /** El backend responde con texto, no con JSON. */
  delete(id: number): Observable<string> {
    return this.http.delete(`${this.inventoryUrl}/${id}`, { responseType: 'text' });
  }

  /** Ingredientes de un plato, o el registro de stock de una bebida o descartable. */
  getRecipe(productId: number): Observable<ProductInventoryResponse[]> {
    return this.http.get<ProductInventoryResponse[]>(
      `${environment.API_URL}/product-inventory/recipe/${productId}`,
    );
  }
}
