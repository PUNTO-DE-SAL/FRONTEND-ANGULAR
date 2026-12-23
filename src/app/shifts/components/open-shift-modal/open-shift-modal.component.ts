import { Component, inject, input, output, signal } from '@angular/core';
import { form, FormField, FormRoot, min, required } from '@angular/forms/signals';
import { firstValueFrom } from 'rxjs';

import { ShiftService } from '@shifts/services/shift.service';
import { FieldErrorComponent } from '@shared/components/field-error/field-error.component';
import { serverError } from '@shared/utils/http-error.utils';

export interface EmployeeOption {
  id: number;
  name: string;
  lastname: string;
  jobName: string;
}

interface OpenShiftForm {
  /** Un `select` nativo trabaja con texto: se convierte a número al enviar. */
  employeeId: string;
  initialAmount: number | null;
  notes: string;
}

@Component({
  selector: 'app-open-shift-modal',
  imports: [FormField, FormRoot, FieldErrorComponent],
  templateUrl: './open-shift-modal.component.html',
})
export class OpenShiftModalComponent {
  private readonly shiftService = inject(ShiftService);

  readonly employees = input<EmployeeOption[]>([]);

  readonly confirmed = output<void>();
  readonly cancelled = output<void>();

  protected readonly shiftForm = form(
    signal<OpenShiftForm>({ employeeId: '', initialAmount: 0, notes: '' }),
    (path) => {
      required(path.employeeId, { message: 'Selecciona un empleado.' });
      required(path.initialAmount, { message: 'Ingresa el monto inicial.' });
      min(path.initialAmount, 0, { message: 'El monto no puede ser negativo.' });
    },
    { submission: { action: () => this.open() } },
  );

  private async open() {
    const { employeeId, initialAmount, notes } = this.shiftForm().value();
    try {
      await firstValueFrom(
        this.shiftService.openShift({
          employeeId: Number(employeeId),
          initialAmount: initialAmount ?? 0,
          notes,
        }),
      );
      this.confirmed.emit();
      return null;
    } catch (error) {
      return serverError(error, 'Error al abrir el turno');
    }
  }
}
