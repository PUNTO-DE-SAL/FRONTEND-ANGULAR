import { Component, input, output } from '@angular/core';

/** Diálogo de confirmación para acciones que no se pueden deshacer. */
@Component({
  selector: 'app-confirm-dialog',
  template: `
    <div class="pds-modal-overlay" (click)="cancelled.emit()">
      <div role="alertdialog" aria-modal="true" [attr.aria-label]="title()"
           class="pds-modal max-w-sm" (click)="$event.stopPropagation()">
        <div class="pds-modal-header">
          <h2 class="pds-modal-title">{{ title() }}</h2>
        </div>
        <div class="pds-modal-body space-y-3">
          <p class="text-sm text-text-secondary">{{ message() }}</p>
          @if (error()) {
            <div role="alert" class="pds-alert-error">{{ error() }}</div>
          }
        </div>
        <div class="pds-modal-footer">
          <button type="button" class="pds-btn-secondary btn-sm" [disabled]="busy()" (click)="cancelled.emit()">
            Cancelar
          </button>
          <button type="button" class="pds-btn-danger btn-sm disabled:opacity-50" [disabled]="busy()" (click)="confirmed.emit()">
            @if (busy()) { <span class="loading loading-spinner loading-sm"></span> }
            {{ confirmLabel() }}
          </button>
        </div>
      </div>
    </div>
  `,
})
export class ConfirmDialogComponent {
  readonly title = input.required<string>();
  readonly message = input.required<string>();
  readonly confirmLabel = input('Eliminar');
  readonly busy = input(false);
  readonly error = input<string | null>(null);

  readonly confirmed = output<void>();
  readonly cancelled = output<void>();
}
