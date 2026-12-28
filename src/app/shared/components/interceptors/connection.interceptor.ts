import { HttpErrorResponse, HttpEvent, HttpHandlerFn, HttpRequest } from '@angular/common/http';
import { inject, untracked } from '@angular/core';
import { catchError, Observable, switchMap, throwError } from 'rxjs';

import { ServerWakeService } from '@shared/services/server-wake.service';
import { UnconfirmedWriteError } from '@shared/utils/http-error.utils';

/** Con la red caída a medias el navegador puede esperar minutos: pasado este tiempo se da por fallida. */
const TIMEOUT_MS = 15_000;
/** Dependen de otro servicio, suben una imagen o suman muchas ventas. */
const SLOW_TIMEOUT_MS = 60_000;
const SLOW = ['/vouchers', '/factiliza/', '/payments/culqi/', '/payments/wallet-qr/', '/reports', '/image'];
/** Consultas que viajan por POST: repetirlas no cambia nada. */
const READS = ['/orders/filter-', '/products/find-by-ids'];
/** Sin respuesta, o respondió el intermediario porque el servidor no lo hizo. */
const NO_ANSWER = [0, 502, 504];

/** Límite de tiempo de cada petición. Va después de `authInterceptor`: renovar el token cuenta aparte. */
export function connectionInterceptor(
  req: HttpRequest<unknown>,
  next: HttpHandlerFn,
): Observable<HttpEvent<unknown>> {
  const matches = (paths: string[]) => paths.some((path) => req.url.includes(path));
  const timeout = matches(SLOW) ? SLOW_TIMEOUT_MS : TIMEOUT_MS;
  const isWrite = req.method !== 'GET' && !matches(READS) && !req.url.includes('/auth/');

  const send = () => next(req.clone({ timeout })).pipe(
    catchError((error: HttpErrorResponse) =>
      throwError(() =>
        isWrite && NO_ANSWER.includes(error.status) ? new UnconfirmedWriteError() : error,
      ),
    ),
  );

  const wake = inject(ServerWakeService);
  return untracked(wake.ready) ? send() : wake.whenReady().pipe(switchMap(send));
}
