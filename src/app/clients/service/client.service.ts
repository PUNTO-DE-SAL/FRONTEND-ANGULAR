import { Service, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { catchError, map, Observable, switchMap, throwError } from 'rxjs';
import { UnconfirmedWriteError } from '@shared/utils/http-error.utils';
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
    return this.http.post<Client>(`${this.baseUrl}/customers`, client);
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
            () => new Error('No se pudo consultar el documento. Revisa que el número sea correcto.')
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

  /** Como lookupDocument, pero sin gastar la consulta si el documento ya es de otro cliente guardado. */
  lookupNewDocument(documentNumber: string, clientId?: number): Observable<CreateClientRequest> {
    return this.findMatching(documentNumber).pipe(
      switchMap((clients) => {
        const owner = clients.find(
          (client) => client.documentNumber === documentNumber && client.id !== clientId,
        );
        return owner
          ? throwError(() => new Error(`Ese documento ya es de ${ClientMapper.getFullName(owner)}`))
          : this.lookupDocument(documentNumber);
      }),
    );
  }

  /** Clientes cuyo nombre, apellido o documento contiene el texto (hasta 50), como una sola página. */
  search(term: string): Observable<RESTClient> {
    return this.findMatching(term).pipe(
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

  findMatching(term: string): Observable<Client[]> {
    return this.http.get<Client[]>(`${this.baseUrl}/customers/search`, {
      params: new HttpParams().set('q', term),
    });
  }

  updateClient(id: number, client: CreateClientRequest): Observable<Client> {
    return this.http.put<Client>(`${this.baseUrl}/customers/${id}`, client);
  }

  deleteClient(id: number): Observable<string> {
    return this.http
      .delete(`${this.baseUrl}/customers/${id}`, { responseType: 'text' })
      .pipe(
        catchError((error) => {
          if (error instanceof UnconfirmedWriteError) return throwError(() => error);
          const message =
            error.status === 409
              ? 'El cliente tiene registros asociados y no puede eliminarse'
              : 'Error al eliminar el cliente.';
          return throwError(() => new Error(message));
        })
      );
  }

  /** Solo el nombre es obligatorio. */
  quickCreate(name: string, extra: Partial<CreateClientRequest> = {}): Observable<Client> {
    return this.http.post<Client>(`${this.baseUrl}/customers`, { ...extra, name });
  }
}
