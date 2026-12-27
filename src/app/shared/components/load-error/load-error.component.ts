import { Component, computed, effect, input, ResourceRef } from '@angular/core';

import { errorMessage } from '@shared/utils/http-error.utils';

/** Un corte breve puede no llegar a cerrar el WebSocket: nadie más pediría recargar. */
const RETRY_MS = 10_000;

/** Aviso con "Reintentar" que aparece solo si la carga de `resource` falló. */
@Component({
  selector: 'app-load-error',
  host: { class: 'block empty:hidden' },
  template: `
    @if (message(); as text) {
      <div role="alert" class="pds-alert-error">
        <i class="fa-solid fa-triangle-exclamation shrink-0"></i>
        <span class="flex-1">{{ text }}@if (stale()) { Se muestra lo último que se cargó.}</span>
        <button type="button" class="btn btn-xs btn-ghost" (click)="resource().reload()">
          Reintentar
        </button>
      </div>
    }
  `,
})
export class LoadErrorComponent {
  readonly resource = input.required<Pick<ResourceRef<unknown>, 'error' | 'reload'>>();
  readonly fallback = input('No se pudo cargar la información.');

  /** Debajo se sigue viendo lo cargado antes del fallo: se reintenta solo hasta ponerlo al día. */
  readonly stale = input(false);

  protected readonly message = computed(() => {
    const error = this.resource().error();
    return error ? errorMessage(error, this.fallback()) : null;
  });

  constructor() {
    effect((onCleanup) => {
      if (!this.stale() || !this.message()) return;
      const resource = this.resource();
      const timer = setTimeout(() => resource.reload(), RETRY_MS);
      onCleanup(() => clearTimeout(timer));
    });
  }
}
