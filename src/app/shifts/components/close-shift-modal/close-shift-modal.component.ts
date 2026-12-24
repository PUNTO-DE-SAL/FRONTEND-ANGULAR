import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, inject, input, output, signal } from '@angular/core';
import { form, FormField, FormRoot, min, required } from '@angular/forms/signals';
import { firstValueFrom } from 'rxjs';

import { Shift } from '@shifts/interfaces/shift.interface';
import { ShiftService } from '@shifts/services/shift.service';
import { FieldErrorComponent } from '@shared/components/field-error/field-error.component';
import { serverError } from '@shared/utils/http-error.utils';

interface CloseShiftForm {
  finalAmount: number | null;
  notes: string;
}

@Component({
  selector: 'app-close-shift-modal',
  imports: [FormField, FormRoot, DatePipe, DecimalPipe, FieldErrorComponent],
  templateUrl: './close-shift-modal.component.html',
})
export class CloseShiftModalComponent {
  private readonly shiftService = inject(ShiftService);

  readonly shift = input.required<Shift>();

  readonly confirmed = output<void>();
  readonly cancelled = output<void>();

  protected readonly shiftForm = form(
    signal<CloseShiftForm>({ finalAmount: 0, notes: '' }),
    (path) => {
      required(path.finalAmount, { message: 'Ingresa el monto contado.' });
      min(path.finalAmount, 0, { message: 'El monto no puede ser negativo.' });
    },
    { submission: { action: () => this.closeShift() } },
  );

  private async closeShift() {
    const { finalAmount, notes } = this.shiftForm().value();
    try {
      await firstValueFrom(
        this.shiftService.closeShift(this.shift().id, { finalAmount: finalAmount ?? 0, notes }),
      );
      this.confirmed.emit();
      return null;
    } catch (error) {
      return serverError(error, 'Error al cerrar el turno');
    }
  }
}
