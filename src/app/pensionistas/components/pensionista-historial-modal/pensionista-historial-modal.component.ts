import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, computed, inject, input, output } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';

import { Pensionista, PensionistaConsumo } from '@pensionistas/interfaces/pensionista.interface';
import { PensionistaService } from '@pensionistas/services/pensionista.service';
import { LoadErrorComponent } from '@shared/components/load-error/load-error.component';
import { valueOr } from '@shared/utils/resource.utils';
import { SkeletonComponent } from '@shared/components/skeleton/skeleton.component';

@Component({
  selector: 'app-pensionista-historial-modal',
  imports: [SkeletonComponent, DatePipe, DecimalPipe, LoadErrorComponent],
  templateUrl: './pensionista-historial-modal.component.html',
})
export class PensionistaHistorialModalComponent {
  private readonly service = inject(PensionistaService);

  readonly pensionista = input.required<Pensionista>();
  readonly closed = output<void>();

  protected readonly consumosResource = rxResource({
    params: () => this.pensionista().id,
    stream: ({ params }) => this.service.findConsumos(params),
  });

  protected readonly consumos = computed(() =>
    valueOr<PensionistaConsumo[]>(this.consumosResource, []),
  );
}
