import { DOCUMENT } from '@angular/common';
import { DestroyRef, inject, Service, signal } from '@angular/core';

import { AuthService } from '@auth/services/auth.service';

const INACTIVITY_TIMEOUT_MS = 10 * 60 * 1000; // 10 minutos de inactividad
const WARNING_SECONDS = 60; // advertir el último minuto
const TICK_MS = 1000;

const TRACKED_EVENTS = [
  'mousemove', 'mousedown', 'keydown',
  'touchstart', 'scroll', 'click', 'wheel',
] as const;

@Service()
export class InactivityService {
  private readonly doc = inject(DOCUMENT);
  private readonly authService = inject(AuthService);

  private lastActivity = Date.now();
  private tracking?: AbortController;

  /** Muestra el toast de advertencia (último minuto) */
  readonly warningActive = signal(false);
  /** Segundos restantes mostrados en el countdown */
  readonly countdown = signal(WARNING_SECONDS);

  constructor() {
    inject(DestroyRef).onDestroy(() => this.stop());
  }

  /** Inicia el tracking al entrar en una ruta autenticada. */
  start(): void {
    if (this.tracking) return;

    // Tras volver a iniciar sesión no debe contar la inactividad anterior
    this.lastActivity = Date.now();
    this.tracking = new AbortController();
    const { signal: aborted } = this.tracking;
    const onActivity = () => (this.lastActivity = Date.now());
    for (const event of TRACKED_EVENTS) {
      this.doc.addEventListener(event, onActivity, { passive: true, signal: aborted });
    }

    const interval = setInterval(() => this.tick(), TICK_MS);
    aborted.addEventListener('abort', () => clearInterval(interval));
  }

  stop(): void {
    this.tracking?.abort();
    this.tracking = undefined;
  }

  /** El usuario confirmó que quiere seguir — reinicia el temporizador */
  extendSession(): void {
    this.lastActivity = Date.now();
    this.warn(null);
  }

  private tick(): void {
    const secondsLeft = Math.ceil((INACTIVITY_TIMEOUT_MS - (Date.now() - this.lastActivity)) / 1000);
    if (secondsLeft <= 0) this.expire();
    else this.warn(secondsLeft <= WARNING_SECONDS ? secondsLeft : null);
  }

  private warn(secondsLeft: number | null): void {
    this.warningActive.set(secondsLeft !== null);
    this.countdown.set(secondsLeft ?? WARNING_SECONDS);
  }

  private expire(): void {
    this.stop();
    this.warningActive.set(false);
    // Limpia el estado de auth pero NO navega — el modal maneja la confirmación
    this.authService.expireByInactivity();
  }
}
