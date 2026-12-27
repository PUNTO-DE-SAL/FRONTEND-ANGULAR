import { computed, inject, Service, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Router } from '@angular/router';
import {
  catchError, finalize, interval, map, Observable, of, shareReplay, switchMap, throwError,
} from 'rxjs';

import { User } from '../interfaces/user.interfaces';
import { AuthResponse, Tokens } from '../interfaces/auth-response.interface';
import { environment } from '@environments/environment';

export type AuthStatus = 'checking' | 'authenticated' | 'not-authenticated';
export type SessionAlertType = 'none' | 'inactivity' | 'invalidated';

const BASE = environment.API_URL;

const ACCESS_TOKEN_KEY  = 'access-token';
const REFRESH_TOKEN_KEY = 'refresh-token';
const USER_KEY          = 'user-data';

/** Extrae el campo `exp` (Unix seconds) del payload del JWT sin librerías. */
function parseTokenExpiry(token: string): number | null {
  try {
    const payload = JSON.parse(atob(token.split('.')[1]));
    return typeof payload.exp === 'number' ? payload.exp * 1000 : null;
  } catch {
    return null;
  }
}

/** Sin red o con el servidor caído: no dice nada sobre la sesión. */
function isServerUnavailable({ status }: HttpErrorResponse): boolean {
  return status === 0 || status >= 500;
}

@Service()
export class AuthService {
  private http   = inject(HttpClient);
  private router = inject(Router);

  private _status      = signal<AuthStatus>('checking');
  private _user        = signal<User | null>(null);
  private _tokens      = signal<Tokens | null>(null);
  private _sessionAlert = signal<SessionAlertType>('none');

  readonly authStatus   = this._status.asReadonly();
  readonly user         = this._user.asReadonly();
  readonly token        = this._tokens.asReadonly();
  /** Igual que en las rutas, el administrador puede todo. */
  hasRole(...roles: string[]): boolean {
    const role = this._user()?.role?.toUpperCase() ?? '';
    return role === 'ADMINISTRADOR' || roles.includes(role);
  }

  /** Tipo de alerta de sesión activa ('none' = sin alerta) */
  readonly sessionAlert = this._sessionAlert.asReadonly();

  /** Segundos restantes hasta que expire el access token. null = sin token. */
  readonly tokenSecondsLeft = computed(() => {
    const token = this._tokens()?.accessToken;
    const expiry = token ? parseTokenExpiry(token) : null;
    return expiry === null ? null : Math.max(0, Math.floor((expiry - this.now()) / 1000));
  });
  private readonly now = toSignal(interval(1000).pipe(map(() => Date.now())), {
    initialValue: Date.now(),
  });

  constructor() {
    this._initFromStorage();
  }

  // ─── Inicialización ─────────────────────────────────────────────

  private _initFromStorage(): void {
    const accessToken  = localStorage.getItem(ACCESS_TOKEN_KEY);
    const refreshToken = localStorage.getItem(REFRESH_TOKEN_KEY);
    const rawUser      = localStorage.getItem(USER_KEY);

    if (!accessToken || !rawUser) {
      this._status.set('not-authenticated');
      return;
    }

    try {
      const user = JSON.parse(rawUser) as User;
      this._user.set(user);
      this._tokens.set({ accessToken, refreshToken: refreshToken ?? '' });
      this._status.set('authenticated');
    } catch {
      this._clearAuthState();
      this._status.set('not-authenticated');
    }
  }

  // ─── Tokens — acceso público ─────────────────────────────────────

  getAccessToken(): string | null {
    return this._tokens()?.accessToken ?? localStorage.getItem(ACCESS_TOKEN_KEY);
  }

  getRefreshToken(): string | null {
    return this._tokens()?.refreshToken ?? localStorage.getItem(REFRESH_TOKEN_KEY);
  }

  isAccessTokenExpiringSoon(thresholdMs = 120_000): boolean {
    const token = this.getAccessToken();
    if (!token) return true;
    const expiry = parseTokenExpiry(token);
    if (!expiry) return true;
    return expiry - Date.now() < thresholdMs;
  }

  isAccessTokenExpired(): boolean {
    const token = this.getAccessToken();
    if (!token) return true;
    const expiry = parseTokenExpiry(token);
    if (!expiry) return true;
    return Date.now() > expiry;
  }

  // ─── Auth operations ─────────────────────────────────────────────

  /** Si falla, el error llega a quien llama: puede ser la clave, la red o demasiados intentos. */
  login(username: string, password: string): Observable<boolean> {
    return this.http
      .post<AuthResponse>(`${BASE}/auth/login`, { username, password })
      .pipe(
        map(resp => this._handleSuccess(resp)),
        catchError((error: HttpErrorResponse) => {
          this._clearAuthState();
          return throwError(() => error);
        })
      );
  }

  /**
   * Valida el token con el backend.
   * Solo limpia el estado si el servidor lo rechaza — NO navega (puede llamarse desde guards).
   * Sin conexión se conserva la sesión guardada.
   */
  checkStatus(): Observable<boolean> {
    const token = this.getAccessToken();
    if (!token) {
      this._clearAuthState();
      return of(false);
    }

    const ready$ = this.isAccessTokenExpired() ? this.refreshAccessToken() : of(true);

    return ready$
      .pipe(
        switchMap(ready => ready
          ? this.http
              .get<AuthResponse>(`${BASE}/auth/check-status`)
              .pipe(map(resp => this._handleSuccess(resp)))
          : of(false)),
        catchError((err: HttpErrorResponse) => {
          if (isServerUnavailable(err)) return of(true);
          this._clearAuthState();
          return of(false);
        })
      );
  }

  /** Renovación en curso, compartida por todas las peticiones y el WebSocket */
  private refreshInFlight$: Observable<boolean> | null = null;

  /**
   * Intenta renovar el access token con el refresh token.
   * Solo limpia el estado si falla — NO navega (es llamado desde el interceptor).
   */
  refreshAccessToken(): Observable<boolean> {
    const refreshToken = this.getRefreshToken();
    if (!refreshToken) {
      this._clearAuthState();
      return of(false);
    }

    if (this.refreshInFlight$) return this.refreshInFlight$;

    this.refreshInFlight$ = this.http
      .post<{ accessToken: string; refreshToken: string }>(
        `${BASE}/auth/refresh-token`,
        { refreshToken }
      )
      .pipe(
        map(tokens => {
          // Se cerró la sesión mientras se renovaba: no revivirla
          if (this.getRefreshToken() !== refreshToken) return false;
          this._tokens.set(tokens);
          localStorage.setItem(ACCESS_TOKEN_KEY, tokens.accessToken);
          if (tokens.refreshToken) {
            localStorage.setItem(REFRESH_TOKEN_KEY, tokens.refreshToken);
          }
          return true;
        }),
        catchError((err: HttpErrorResponse) => {
          // Sin red o con el servidor caído la sesión sigue siendo válida
          if (isServerUnavailable(err)) return throwError(() => err);
          this._clearAuthState();  // Solo limpia — el interceptor maneja la navegación
          return of(false);
        }),
        finalize(() => (this.refreshInFlight$ = null)),
        // Compartido y sin refCount: cancelar una petición no corta la renovación
        shareReplay(1)
      );

    return this.refreshInFlight$;
  }

  /**
   * Cierra la sesión del usuario.
   * Limpia el estado Y navega a login. Solo llamar desde acciones explícitas del usuario
   * (botón logout, confirmación de modal).
   */
  logout(): void {
    const token = this.getAccessToken();
    this._clearAuthState();
    this._sessionAlert.set('none');

    if (token) {
      this.http
        .post(`${BASE}/auth/logout`, {}, {
          headers: { Authorization: `Bearer ${token}` },
        })
        .subscribe({ error: () => {} });
    }

    this.router.navigateByUrl('/auth/login');
  }

  /**
   * Llamado por InactivityService cuando expira por inactividad.
   * Limpia el estado pero NO navega — muestra modal para que el usuario confirme.
   */
  expireByInactivity(): void {
    this._clearAuthState();
    this._sessionAlert.set('inactivity');
  }

  /**
   * Llamado por el interceptor cuando el refresh token falla (sesión revocada
   * desde otro dispositivo o pestaña).
   * Limpia el estado pero NO navega — muestra modal informativo.
   */
  invalidateFromExternal(): void {
    this._clearAuthState();
    this._sessionAlert.set('invalidated');
  }

  /** El usuario reconoció la alerta → navegar a login y limpiar alerta. */
  acknowledgeExpiry(): void {
    this._sessionAlert.set('none');
    this.router.navigateByUrl('/auth/login');
  }

  // ─── Helpers privados ────────────────────────────────────────────

  private _handleSuccess({ tokens: received, user }: AuthResponse): boolean {
    // check-status no devuelve refresh token: se conserva el actual
    const tokens: Tokens = {
      accessToken: received.accessToken,
      refreshToken: received.refreshToken || this.getRefreshToken() || '',
    };

    this._user.set(user);
    this._tokens.set(tokens);
    this._status.set('authenticated');

    localStorage.setItem(ACCESS_TOKEN_KEY,  tokens.accessToken);
    localStorage.setItem(REFRESH_TOKEN_KEY, tokens.refreshToken);
    localStorage.setItem(USER_KEY, JSON.stringify(user));

    return true;
  }

  /**
   * Solo limpia el estado en memoria y localStorage.
   * No navega — úsalo en guards e interceptores.
   */
  private _clearAuthState(): void {
    this._status.set('not-authenticated');
    this._user.set(null);
    this._tokens.set(null);
    this._clearStorage();
  }

  private _clearStorage(): void {
    localStorage.removeItem(ACCESS_TOKEN_KEY);
    localStorage.removeItem(REFRESH_TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  }
}
