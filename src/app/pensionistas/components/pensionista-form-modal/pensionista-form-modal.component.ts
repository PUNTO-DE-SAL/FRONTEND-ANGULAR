import { DecimalPipe } from '@angular/common';
import { Component, computed, inject, input, linkedSignal, output } from '@angular/core';
import { form, FormField, FormRoot, min, required } from '@angular/forms/signals';
import { firstValueFrom } from 'rxjs';

import {
  CustomerOption,
  CustomerSearchComponent,
} from '@clients/components/customer-search/customer-search.component';
import { CreatePensionistaRequest, Pensionista } from '@pensionistas/interfaces/pensionista.interface';
import { PensionistaService } from '@pensionistas/services/pensionista.service';
import { FieldErrorComponent } from '@shared/components/field-error/field-error.component';
import { wholeNumber } from '@shared/utils/form-rules.utils';
import { serverError } from '@shared/utils/http-error.utils';

interface PensionistaForm {
  customer: CustomerOption | null;
  planCredits: number | null;
  planPricePerMeal: number | null;
  notes: string;
}

@Component({
  selector: 'app-pensionista-form-modal',
  imports: [DecimalPipe, FormField, FormRoot, CustomerSearchComponent, FieldErrorComponent],
  templateUrl: './pensionista-form-modal.component.html',
})
export class PensionistaFormModalComponent {
  private readonly service = inject(PensionistaService);

  readonly editTarget = input<Pensionista | null>(null);

  readonly confirmed = output<void>();
  readonly cancelled = output<void>();

  protected readonly planForm = form(
    linkedSignal<PensionistaForm>(() => {
      const target = this.editTarget();
      if (!target) return { customer: null, planCredits: 30, planPricePerMeal: 9, notes: '' };
      const { customerId, name, planCredits, planPricePerMeal, notes } = target;
      return {
        customer: customerId === null ? null : { id: customerId, name },
        planCredits,
        planPricePerMeal,
        notes: notes ?? '',
      };
    }),
    (path) => {
      required(path.customer, { message: 'Selecciona un cliente.' });
      required(path.planCredits, { message: 'Ingresa los créditos.' });
      min(path.planCredits, 1, { message: 'Debe tener al menos 1 crédito.' });
      wholeNumber(path.planCredits, 'Los créditos deben ser un número entero.');
      required(path.planPricePerMeal, { message: 'Ingresa el precio.' });
      min(path.planPricePerMeal, 0.01, { message: 'El precio debe ser mayor a 0.' });
    },
    { submission: { action: () => this.save() } },
  );

  protected readonly planTotal = computed(() => {
    const { planCredits, planPricePerMeal } = this.planForm().value();
    return (planCredits ?? 0) * (planPricePerMeal ?? 0);
  });

  private async save() {
    const { customer, planCredits, planPricePerMeal, notes } = this.planForm().value();
    const dto: CreatePensionistaRequest = {
      customerId: customer!.id,
      planCredits: planCredits!,
      planPricePerMeal: planPricePerMeal!,
      notes,
    };
    const target = this.editTarget();

    try {
      await firstValueFrom(
        target ? this.service.update(target.id, dto) : this.service.create(dto),
      );
      this.confirmed.emit();
      return null;
    } catch (error) {
      return serverError(error, 'Error al guardar');
    }
  }
}
