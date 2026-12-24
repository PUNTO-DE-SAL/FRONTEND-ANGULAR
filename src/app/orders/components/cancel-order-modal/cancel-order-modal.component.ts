import { Component, input, output, signal } from '@angular/core';
import { form, FormField, FormRoot, maxLength, required } from '@angular/forms/signals';

@Component({
  selector: 'app-cancel-order-modal',
  imports: [FormField, FormRoot],
  templateUrl: './cancel-order-modal.component.html',
})
export class CancelOrderModalComponent {
  /** Mesa o separación a la que pertenece. */
  readonly place = input.required<string>();
  /** Lo ya cocinado no vuelve al inventario. */
  readonly cooked = input(false);

  readonly confirm = output<string>();
  readonly closed = output<void>();

  protected readonly cancelForm = form(
    signal({ reason: '' }),
    (path) => {
      required(path.reason);
      maxLength(path.reason, 200);
    },
    {
      submission: {
        action: async (field) => {
          const reason = field.reason().value().trim();
          if (reason) this.confirm.emit(reason);
        },
      },
    },
  );
}
