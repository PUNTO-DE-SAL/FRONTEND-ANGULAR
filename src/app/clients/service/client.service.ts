import { Service, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { catchError, map, Observable, throwError } from 'rxjs';
import { environment } from '@src/environments/environment';
import {
  Client,
  CreateClientRequest,
  RESTClient,
} from '../interfaces/client.interface';
import {
  RESTDniResponse,
  RESTRucResponse,
} from '@src/app/shared/interfaces/factiliza.interface';
import { ClientMapper } from '../mapper/client.mapper';

interface ClientOptions {
  page?: number;
  limit?: number;
}

const DNI_PATTERN = /^\d{8}$/;
const RUC_PATTERN = /^\d{11}$/;

@Service()
export class ClientService {
  private http = inject(HttpClient);
  private baseUrl = `${environment.API_URL}`;

  createClient(client: CreateClientRequest): Observable<Client> {
    return this.http.post<Client>(`${this.baseUrl}/customers`, client).pipe(
      catchError((error) => {
        console.error('Error creating client:', error);
        return throwError(
          () =>
            new Error(
              'Error al crear el cliente. Por favor, intente nuevamente.'
            )
        );
      })
    );
  }

  /** Datos de un DNI (8 dígitos) o RUC (11 dígitos) listos para registrar al cliente. */
  lookupDocument(documentNumber: string): Observable<CreateClientRequest> {
    const kind = DNI_PATTERN.test(documentNumber)
      ? 'dni'
      : RUC_PATTERN.test(documentNumber)
        ? 'ruc'
        : null;

    if (!kind) {
      return throwError(
        () => new Error('Ingresa un DNI (8 dígitos) o RUC (11 dígitos) válido')
      );
    }

    return this.http
      .get<RESTDniResponse | RESTRucResponse>(
        `${this.baseUrl}/factiliza/consultar/${kind}/${documentNumber}`
      )
      .pipe(
        catchError((error) => {
          console.error('Error consulting document:', error);
          return throwError(
            () => new Error('Error al consultar el documento. Intenta nuevamente.')
          );
        }),
        map(({ success, message, data }) => {
          if (!success) {
            throw new Error(message || 'No se encontró información del documento');
          }
          return ClientMapper.fromDocument(documentNumber, kind, data);
        })
      );
  }

  /** Busca por documento si el texto es numérico y por nombre en otro caso. */
  search(term: string): Observable<RESTClient> {
    const results$ = /^\d+$/.test(term) ? this.searchByDocument(term) : this.searchByName(term);
    return results$.pipe(
      map((content) => ({
        content,
        totalPages: 1,
        totalElements: content.length,
        size: content.length,
        page: 1,
        empty: content.length === 0,
      }))
    );
  }

  searchByDocument(document: string): Observable<Client[]> {
    return this.http.get<Client[]>(
      `${this.baseUrl}/customers/document/${document}`
    );
  }

  getClientById(id: number): Observable<Client> {
    return this.http.get<Client>(`${this.baseUrl}/customers/${id}`).pipe(
      catchError((error) => {
        console.error('Error fetching client:', error);
        return throwError(
          () => new Error('Error al obtener el cliente. Por favor, intente nuevamente.')
        );
      })
    );
  }

  fetchClientsPage(options: ClientOptions = {}): Observable<RESTClient> {
    const { page = 1, limit = 10 } = options;
    const params = new HttpParams()
      .set('page', page.toString())
      .set('limit', limit.toString());
    return this.http.get<RESTClient>(`${this.baseUrl}/customers`, { params });
  }

  searchByName(name: string): Observable<Client[]> {
    return this.http.get<Client[]>(`${this.baseUrl}/customers/search`, {
      params: new HttpParams().set('q', name),
    });
  }

  updateClient(id: number, client: CreateClientRequest): Observable<Client> {
    return this.http.put<Client>(`${this.baseUrl}/customers/${id}`, client).pipe(
      catchError((error) => {
        console.error('Error updating client:', error);
        return throwError(() => new Error('Error al actualizar el cliente.'));
      })
    );
  }

  deleteClient(id: number): Observable<string> {
    return this.http
      .delete(`${this.baseUrl}/customers/${id}`, { responseType: 'text' })
      .pipe(
        catchError((error) => {
          const message =
            error.status === 409
              ? 'El cliente tiene registros asociados y no puede eliminarse'
              : 'Error al eliminar el cliente.';
          return throwError(() => new Error(message));
        })
      );
  }

  quickCreate(name: string, lastname?: string, phone?: string): Observable<Client> {
    return this.http.post<Client>(`${this.baseUrl}/customers`, { name, lastname, phone }).pipe(
      catchError((error) => {
        console.error('Error creating client:', error);
        return throwError(() => new Error('Error al crear el cliente.'));
      })
    );
  }
}
