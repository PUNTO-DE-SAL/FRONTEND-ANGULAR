import { Component, computed, input } from '@angular/core';
import { ReadonlyFieldState } from '@angular/forms/signals';

/** Primer error de un campo (o del formulario) una vez que el usuario lo tocó o intentó enviar. */
@Component({
  selector: 'app-field-error',
  host: { class: 'block empty:hidden' },
  template: `
    @if (message(); as text) {
      <p role="alert" class="text-xs text-status-cancelled font-ui mt-1">{{ text }}</p>
    }
  `,
})
export class FieldErrorComponent {
  readonly state = input.required<ReadonlyFieldState<unknown>>();

  protected readonly message = computed(() => {
    const state = this.state();
    return state.touched() ? (state.errors()[0]?.message ?? null) : null;
  });
}
