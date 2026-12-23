import {
  Component,
  effect,
  inject,
  input,
  output,
  signal,
  ChangeDetectionStrategy
} from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ShiftService } from '@shifts/services/shift.service';
import { CloseShiftRequest, Shift } from '@shifts/interfaces/shift.interface';

@Component({
  selector: 'app-close-shift-modal',
  standalone: true,
  imports: [FormsModule, DatePipe, DecimalPipe],
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './close-shift-modal.component.html',
})
export class CloseShiftModalComponent {
  private shiftService = inject(ShiftService);

  show = input<boolean>(false);
  shift = input<Shift | null>(null);

  confirmed = output<void>();
  cancelled = output<void>();

  form = signal<CloseShiftRequest>({ finalAmount: 0 });
  saving = signal(false);
  error = signal<string | null>(null);

  constructor() {
    effect(() => {
      if (this.show()) {
        this.form.set({ finalAmount: 0, notes: '' });
        this.error.set(null);
      }
    });
  }

  setAmount(v: string) {
    this.form.update((f) => ({ ...f, finalAmount: +v }));
  }
  setNotes(v: string) {
    this.form.update((f) => ({ ...f, notes: v }));
  }

  confirm() {
    const s = this.shift();
    if (!s) return;
    if (this.form().finalAmount < 0) {
      this.error.set('Ingresa un monto válido.');
      return;
    }
    this.saving.set(true);
    this.error.set(null);
    this.shiftService.closeShift(s.id, this.form()).subscribe({
      next: () => {
        this.saving.set(false);
        this.confirmed.emit();
      },
      error: (err) => {
        this.error.set(err?.error?.message ?? 'Error al cerrar el turno');
        this.saving.set(false);
      },
    });
  }
}
