import { DatePipe, TitleCasePipe } from '@angular/common';
import { Component, input, output, signal } from '@angular/core';

import { ConfirmReadyModalComponent } from '@kitchen/components/order-card/confirm-ready-modal/confirm-ready-modal.component';
import { Separacion } from '@separaciones/interfaces/separacion.interface';
import { ListStateComponent } from '@shared/components/list-state/list-state.component';
import { daysAgo } from '@shared/utils/date-range.utils';

/** Separaciones abiertas para cocina: qué preparar y para quién. Se entregan y cancelan desde Separaciones. */
@Component({
  selector: 'app-kitchen-separacion-list',
  imports: [ConfirmReadyModalComponent, DatePipe, ListStateComponent, TitleCasePipe],
  templateUrl: './kitchen-separacion-list.component.html',
})
export class KitchenSeparacionListComponent {
  readonly separaciones = input.required<Separacion[]>();
  readonly busy = input<ReadonlySet<number>>(new Set());
  readonly isLoading = input(false);
  readonly errorMessage = input<string | null>(null);

  readonly retry = output<void>();
  readonly ready = output<number>();

  protected readonly confirming = signal<number | null>(null);
  protected readonly today = daysAgo(0);

  protected confirmReady() {
    const id = this.confirming();
    this.confirming.set(null);
    if (id !== null) this.ready.emit(id);
  }
}
