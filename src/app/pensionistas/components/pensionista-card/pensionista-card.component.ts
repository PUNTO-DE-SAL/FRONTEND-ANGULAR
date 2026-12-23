import { Component, input, output, ChangeDetectionStrategy } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { Pensionista } from '@pensionistas/interfaces/pensionista.interface';

@Component({
  selector: 'app-pensionista-card',
  standalone: true,
  imports: [DecimalPipe],
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './pensionista-card.component.html',
})
export class PensionistaCardComponent {
  pensionista = input.required<Pensionista>();

  edit      = output<Pensionista>();
  renew     = output<Pensionista>();
  historial = output<Pensionista>();

  creditsPercent(p: Pensionista): number {
    return p.planCredits > 0 ? Math.round((p.creditsRemaining / p.planCredits) * 100) : 0;
  }

  creditsColor(p: Pensionista): string {
    const pct = this.creditsPercent(p);
    if (pct <= 10) return 'text-red-400';
    if (pct <= 30) return 'text-orange-400';
    return 'text-status-ready';
  }
}
