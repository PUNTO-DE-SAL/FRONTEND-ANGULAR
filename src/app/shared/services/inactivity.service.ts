import { DOCUMENT } from '@angular/common';
import { DestroyRef, inject, Service, signal } from '@angular/core';

import { AuthService } from '@auth/services/auth.service';

/** Tiempo sin tener el sistema a la vista tras el que se cierra la sesión */
export const AWAY_TIMEOUT_MINUTES = 10;
const AWAY_TIMEOUT_MS = AWAY_TIMEOUT_MINUTES * 60 * 1000;
const TICK_MS = 1000;
/** Espera entre intentos de renovación si no hay conexión */
const RENEW_RETRY_MS = 15_000;
/** Compartido entre pestañas: una olvidada no debe cerrar la que está en uso */
const LAST_SEEN_KEY = 'pds-last-seen';

/** Mantiene la sesión mientras la página esté a la vista y la cierra si se deja de ver. */
@Service()
export class InactivityService {
  private readonly doc = inject(DOCUMENT);
  private readonly authService = inject(AuthService);

  private readonly _secondsLeft = signal(AWAY_TIMEOUT_MS / 1000);
  /** Segundos hasta cerrar la sesión: solo baja sin el sistema a la vista y al volver se reinicia. */
  readonly secondsLeft = this._secondsLeft.asReadonly();

  private nextRenewal = 0;
  private tracking?: AbortController;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.stop());
  }

  /** Inicia el tracking al entrar en una ruta autenticada. */
  start(): void {
    if (this.tracking) return;

    // Tras volver a iniciar sesión no debe contar el tiempo anterior
    this.markSeen();
    this.updateSecondsLeft();
    this.nextRenewal = 0;
    this.tracking = new AbortController();
    const { signal: aborted } = this.tracking;

    // El navegador frena los temporizadores en segundo plano: al volver se revisa enseguida
    this.doc.addEventListener('visibilitychange', () => this.tick(), { signal: aborted });
    const interval = setInterval(() => this.tick(), TICK_MS);
    aborted.addEventListener('abort', () => clearInterval(interval));
  }

  stop(): void {
    this.tracking?.abort();
    this.tracking = undefined;
  }

  private tick(): void {
    // Antes de contar la visita actual: el equipo pudo estar suspendido
    if (Date.now() - this.lastSeen() >= AWAY_TIMEOUT_MS) {
      this.stop();
      // Limpia el estado de auth pero NO navega — el modal maneja la confirmación
      this.authService.expireByInactivity();
      return;
    }
    const visible = this.doc.visibilityState === 'visible';
    if (visible) this.markSeen();
    this.updateSecondsLeft();
    if (visible) this.renewToken();
  }

  private renewToken(): void {
    if (Date.now() < this.nextRenewal || !this.authService.isAccessTokenExpiringSoon()) return;

    this.nextRenewal = Date.now() + RENEW_RETRY_MS;
    this.authService.refreshAccessToken().subscribe({
      next: (renewed) => {
        // Sin tracking la sesión ya se cerró a propósito
        if (!renewed && this.tracking) {
          this.stop();
          this.authService.invalidateFromExternal();
        }
      },
      error: () => {}, // Sin conexión: se reintenta
    });
  }

  /** Cuenta desde la última vez a la vista en cualquier pestaña. */
  private updateSecondsLeft(): void {
    this._secondsLeft.set(Math.ceil((AWAY_TIMEOUT_MS - (Date.now() - this.lastSeen())) / 1000));
  }

  private markSeen(): void {
    localStorage.setItem(LAST_SEEN_KEY, String(Date.now()));
  }

  private lastSeen(): number {
    return Number(localStorage.getItem(LAST_SEEN_KEY)) || Date.now();
  }
}
