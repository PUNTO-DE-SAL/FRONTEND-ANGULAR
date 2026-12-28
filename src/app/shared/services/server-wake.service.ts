import { HttpBackend, HttpClient, HttpErrorResponse } from '@angular/common/http';
import { inject, Service, signal } from '@angular/core';
import { catchError, defer, finalize, map, Observable, of, retry, shareReplay, throwError, timer } from 'rxjs';

import { environment } from '@environments/environment';

/** El servidor se duerme sin uso y en Railway tarda de 20 a 90 segundos en arrancar: pasado este tiempo es otra falla. */
const MAX_WAIT_MS = 180_000;
const RETRY_MS = 2_000;
/** Un intento hecho durante el arranque puede quedar colgado: se abandona y se repite. */
const TRY_MS = 10_000;
/** Antes de esto es una respuesta normal y el aviso solo parpadearía. */
const NOTICE_MS = 2_000;
/** Mientras arranca responde el intermediario o no responde nadie. */
const ASLEEP = [0, 502, 503, 504];

/** Espera a que el servidor despierte antes de la primera petición, para no tener que repetir ninguna. */
@Service()
export class ServerWakeService {
  /** Sin interceptores: el de conexión espera a este servicio. */
  private readonly http = new HttpClient(inject(HttpBackend));

  private readonly _waking = signal(false);
  readonly waking = this._waking.asReadonly();

  private readonly _ready = signal(false);
  readonly ready = this._ready.asReadonly();

  private readonly ready$ = defer(() => {
    const deadline = Date.now() + MAX_WAIT_MS;
    const notice = setTimeout(() => this._waking.set(true), NOTICE_MS);
    return this.http
      .get(`${environment.API_URL}/actuator/health`, { responseType: 'text', timeout: TRY_MS })
      .pipe(
        retry({
          delay: (error: HttpErrorResponse) =>
            ASLEEP.includes(error.status) && Date.now() < deadline
              ? timer(RETRY_MS)
              : throwError(() => error),
        }),
        // Si no despertó, cada petición mostrará su propio error
        catchError(() => of(null)),
        map(() => this._ready.set(true)),
        finalize(() => {
          clearTimeout(notice);
          this._waking.set(false);
        }),
      );
  }).pipe(shareReplay(1));

  /** Emite cuando ya se puede enviar. Todas las llamadas comparten la misma espera. */
  whenReady(): Observable<void> {
    return this.ready$;
  }
}
