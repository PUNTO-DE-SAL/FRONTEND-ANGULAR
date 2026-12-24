import { Component, computed, input, ResourceRef } from '@angular/core';

import { errorMessage } from '@shared/utils/http-error.utils';

/** Aviso con "Reintentar" que aparece solo si la carga de `resource` falló. */
@Component({
  selector: 'app-load-error',
  host: { class: 'block empty:hidden' },
  template: `
    @if (message(); as text) {
      <div role="alert" class="pds-alert-error">
        <i class="fa-solid fa-triangle-exclamation shrink-0"></i>
        <span class="flex-1">{{ text }}</span>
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

  protected readonly message = computed(() => {
    const error = this.resource().error();
    return error ? errorMessage(error, this.fallback()) : null;
  });
}
