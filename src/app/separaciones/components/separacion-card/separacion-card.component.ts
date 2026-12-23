import { Component, input, output, ChangeDetectionStrategy } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { Separacion, SeparacionStatus } from '@separaciones/interfaces/separacion.interface';

@Component({
  selector: 'app-separacion-card',
  standalone: true,
  imports: [DecimalPipe],
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './separacion-card.component.html',
})
export class SeparacionCardComponent {
  separacion = input.required<Separacion>();

  changeStatus = output<SeparacionStatus>();
  cancel       = output<void>();

  statusLabel(s: SeparacionStatus): string {
    const labels: Record<SeparacionStatus, string> = {
      PENDIENTE: 'Pendiente', LISTA: 'Lista', ENTREGADA: 'Entregada', CANCELADA: 'Cancelada',
    };
    return labels[s];
  }

  statusClass(s: SeparacionStatus): string {
    const classes: Record<SeparacionStatus, string> = {
      PENDIENTE: 'bg-status-pending/15 text-status-pending border border-status-pending/30',
      LISTA:     'bg-status-ready/15 text-status-ready border border-status-ready/30',
      ENTREGADA: 'bg-status-completed/15 text-status-completed border border-status-completed/30',
      CANCELADA: 'bg-status-cancelled/15 text-status-cancelled border border-status-cancelled/30',
    };
    return classes[s];
  }

  statusBorderClass(s: SeparacionStatus): string {
    const classes: Record<SeparacionStatus, string> = {
      PENDIENTE: 'border-l-yellow-400',
      LISTA:     'border-l-teal-400',
      ENTREGADA: 'border-l-gray-400',
      CANCELADA: 'border-l-red-500',
    };
    return classes[s];
  }
}
