import { Component, effect, inject, input, output, signal, ChangeDetectionStrategy } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { PensionistaService } from '@pensionistas/services/pensionista.service';
import { Pensionista } from '@pensionistas/interfaces/pensionista.interface';

@Component({
  selector: 'app-pensionista-renew-modal',
  standalone: true,
  imports: [DecimalPipe],
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './pensionista-renew-modal.component.html',
})
export class PensionistaRenewModalComponent {
  private service = inject(PensionistaService);

  show       = input<boolean>(false);
  pensionista = input<Pensionista | null>(null);

  confirmed = output<void>();
  cancelled = output<void>();

  credits  = signal(30);
  saving   = signal(false);
  error    = signal<string | null>(null);

  constructor() {
    effect(() => {
      if (this.show()) {
        this.credits.set(30);
        this.error.set(null);
      }
    });
  }

  setCredits(v: string) { this.credits.set(+v); }

  renew() {
    const p = this.pensionista();
    if (!p || this.credits() < 1) return;
    this.saving.set(true);
    this.error.set(null);
    this.service.renew(p.id, this.credits()).subscribe({
      next: () => { this.saving.set(false); this.confirmed.emit(); },
      error: (err) => {
        this.error.set(err?.error?.message ?? 'Error al renovar');
        this.saving.set(false);
      },
    });
  }
}
