import {
  Component,
  effect,
  inject,
  input,
  output,
  signal,
  ChangeDetectionStrategy
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ShiftService } from '@shifts/services/shift.service';
import { OpenShiftRequest } from '@shifts/interfaces/shift.interface';

export interface EmployeeOption {
  id: number;
  name: string;
  lastname: string;
  jobName: string;
}

@Component({
  selector: 'app-open-shift-modal',
  standalone: true,
  imports: [FormsModule],
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './open-shift-modal.component.html',
})
export class OpenShiftModalComponent {
  private shiftService = inject(ShiftService);

  show = input<boolean>(false);
  employees = input<EmployeeOption[]>([]);

  confirmed = output<void>();
  cancelled = output<void>();

  form = signal<OpenShiftRequest>({ employeeId: 0, initialAmount: 0 });
  saving = signal(false);
  error = signal<string | null>(null);

  constructor() {
    effect(() => {
      if (this.show()) {
        this.form.set({ employeeId: 0, initialAmount: 0, notes: '' });
        this.error.set(null);
      }
    });
  }

  setEmployee(id: string) {
    this.form.update((f) => ({ ...f, employeeId: +id }));
  }
  setAmount(v: string) {
    this.form.update((f) => ({ ...f, initialAmount: +v }));
  }
  setNotes(v: string) {
    this.form.update((f) => ({ ...f, notes: v }));
  }

  confirm() {
    const f = this.form();
    if (!f.employeeId || f.initialAmount < 0) {
      this.error.set('Selecciona un empleado e ingresa el monto inicial.');
      return;
    }
    this.saving.set(true);
    this.error.set(null);
    this.shiftService.openShift(f).subscribe({
      next: () => {
        this.saving.set(false);
        this.confirmed.emit();
      },
      error: (err) => {
        this.error.set(err?.error?.message ?? 'Error al abrir el turno');
        this.saving.set(false);
      },
    });
  }
}
