import { Component, computed, inject, input, output, ChangeDetectionStrategy } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { DatePipe, DecimalPipe } from '@angular/common';
import { of } from 'rxjs';
import { PensionistaService } from '@pensionistas/services/pensionista.service';
import { Pensionista } from '@pensionistas/interfaces/pensionista.interface';

@Component({
  selector: 'app-pensionista-historial-modal',
  standalone: true,
  imports: [DatePipe, DecimalPipe],
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './pensionista-historial-modal.component.html',
})
export class PensionistaHistorialModalComponent {
  private service = inject(PensionistaService);

  show       = input<boolean>(false);
  pensionista = input<Pensionista | null>(null);

  closed = output<void>();

  consumosResource = rxResource({
    params: () => this.pensionista()?.id,
    stream: ({ params }) => params != null
      ? this.service.findConsumos(params)
      : of([]),
  });

  consumos = computed(() => this.consumosResource.value() ?? []);
}
