import { DecimalPipe } from '@angular/common';
import { Component, computed, inject, input, output, signal } from '@angular/core';
import { form, FormField, FormRoot, min, required } from '@angular/forms/signals';
import { firstValueFrom } from 'rxjs';

import { Pensionista } from '@pensionistas/interfaces/pensionista.interface';
import { PensionistaService } from '@pensionistas/services/pensionista.service';
import { FieldErrorComponent } from '@shared/components/field-error/field-error.component';
import { wholeNumber } from '@shared/utils/form-rules.utils';
import { serverError } from '@shared/utils/http-error.utils';

@Component({
  selector: 'app-pensionista-renew-modal',
  imports: [DecimalPipe, FormField, FormRoot, FieldErrorComponent],
  templateUrl: './pensionista-renew-modal.component.html',
})
export class PensionistaRenewModalComponent {
  private readonly service = inject(PensionistaService);

  readonly pensionista = input.required<Pensionista>();

  readonly confirmed = output<void>();
  readonly cancelled = output<void>();

  protected readonly renewForm = form(
    signal<{ credits: number | null }>({ credits: 30 }),
    (path) => {
      required(path.credits, { message: 'Ingresa los créditos.' });
      min(path.credits, 1, { message: 'Debe agregar al menos 1 crédito.' });
      wholeNumber(path.credits, 'Los créditos deben ser un número entero.');
    },
    { submission: { action: () => this.renew() } },
  );

  protected readonly cost = computed(
    () => (this.renewForm.credits().value() ?? 0) * this.pensionista().planPricePerMeal,
  );

  private async renew() {
    try {
      await firstValueFrom(
        this.service.renew(this.pensionista().id, this.renewForm.credits().value()!),
      );
      this.confirmed.emit();
      return null;
    } catch (error) {
      return serverError(error, 'Error al renovar');
    }
  }
}
