import { Component, computed, input, output } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { Separacion, SeparacionStatus } from '@separaciones/interfaces/separacion.interface';
import { OrderStatus } from '@orders/interfaces/order.interface';
import { daysAgo } from '@shared/utils/date-range.utils';

@Component({
  selector: 'app-separacion-card',
  host: { class: 'block' },
  imports: [DatePipe, DecimalPipe],
  templateUrl: './separacion-card.component.html',
})
export class SeparacionCardComponent {
  separacion = input.required<Separacion>();
  /** Con una petición en curso no se puede volver a pulsar. */
  busy = input(false);

  /** Quedó sin entregar otro día. */
  protected readonly isOld = computed(() => this.separacion().date !== daysAgo(0));

  /** El cobro empieza al entregarla y se registra en Pedidos. */
  protected readonly charge = computed(() => {
    switch (this.separacion().orderStatus) {
      case OrderStatus.DELIVERED: return { label: 'Por cobrar en Pedidos', class: 'text-status-delivered' };
      case OrderStatus.PAID:      return { label: 'Cobrada', class: 'text-status-ready' };
      case OrderStatus.CANCELLED: return { label: 'Cobro cancelado', class: 'text-status-cancelled' };
      default:                    return null;
    }
  });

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
