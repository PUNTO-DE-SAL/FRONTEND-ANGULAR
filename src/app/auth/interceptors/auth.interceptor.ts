import {
  HttpErrorResponse,
  HttpEvent,
  HttpHandlerFn,
  HttpRequest,
} from '@angular/common/http';
import { inject, untracked } from '@angular/core';
import { catchError, Observable, switchMap, throwError } from 'rxjs';

import { AuthService } from '@auth/services/auth.service';

const SKIP_INTERCEPTOR = [
  '/auth/login',
  '/auth/refresh-token',
  '/auth/logout',
];

const SKIP_REFRESH = ['/auth/check-status'];

export function authInterceptor(
  req: HttpRequest<unknown>,
  next: HttpHandlerFn
): Observable<HttpEvent<unknown>> {
  if (SKIP_INTERCEPTOR.some(p => req.url.includes(p))) {
    return next(req);
  }

  const auth = inject(AuthService);

  if (SKIP_REFRESH.some(p => req.url.includes(p))) {
    return next(addBearer(req, auth.getAccessToken()));
  }

  // Sin untracked, un effect() que pide datos se repetiría en cada renovación del token
  return untracked(() => handleRequest(req, next, auth));
}

function handleRequest(
  req: HttpRequest<unknown>,
  next: HttpHandlerFn,
  auth: AuthService
): Observable<HttpEvent<unknown>> {
  // Renovar antes de enviar si el token venció o está por vencer
  if (auth.getAccessToken() && auth.isAccessTokenExpiringSoon()) {
    return refreshAndRetry(req, next, auth);
  }

  return next(addBearer(req, auth.getAccessToken())).pipe(
    catchError((err: HttpErrorResponse) => {
      if (err.status === 401) {
        return refreshAndRetry(req, next, auth);
      }
      return throwError(() => err);
    })
  );
}

function refreshAndRetry(
  req: HttpRequest<unknown>,
  next: HttpHandlerFn,
  auth: AuthService
): Observable<HttpEvent<unknown>> {
  // AuthService comparte la renovación: aunque lleguen varias peticiones hay un solo refresh
  return auth.refreshAccessToken().pipe(
    switchMap(success => {
      if (!success) {
        auth.invalidateFromExternal();
        return throwError(() => new Error('Session invalidated'));
      }
      return next(addBearer(req, auth.getAccessToken()));
    })
  );
}

function addBearer(
  req: HttpRequest<unknown>,
  token: string | null
): HttpRequest<unknown> {
  if (!token) return req;
  return req.clone({
    setHeaders: {
      Authorization: `Bearer ${token}`,
      'ngrok-skip-browser-warning': 'true',
    },
  });
}
