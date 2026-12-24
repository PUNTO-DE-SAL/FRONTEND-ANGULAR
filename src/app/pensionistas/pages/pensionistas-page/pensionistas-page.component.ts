import { Component, computed, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';

import { PensionistaService } from '@pensionistas/services/pensionista.service';
import { Pensionista, RESTPensionista } from '@pensionistas/interfaces/pensionista.interface';
import { LoadErrorComponent } from '@shared/components/load-error/load-error.component';
import { valueOr } from '@shared/utils/resource.utils';
import { PageHeaderComponent } from '@shared/components/page-header/page-header.component';
import { KpiCardComponent } from '@shared/components/kpi-card/kpi-card.component';
import { PensionistaCardComponent } from '@pensionistas/components/pensionista-card/pensionista-card.component';
import { PensionistaFormModalComponent } from '@pensionistas/components/pensionista-form-modal/pensionista-form-modal.component';
import { PensionistaRenewModalComponent } from '@pensionistas/components/pensionista-renew-modal/pensionista-renew-modal.component';
import { PensionistaHistorialModalComponent } from '@pensionistas/components/pensionista-historial-modal/pensionista-historial-modal.component';
import { SkeletonComponent } from '@shared/components/skeleton/skeleton.component';
import { matchesSearch } from '@shared/utils/search.utils';

type PensionistaFilter = 'all' | 'active' | 'no-credits';

@Component({
  selector: 'app-pensionistas-page',
  imports: [
    SkeletonComponent,
    LoadErrorComponent,
    PageHeaderComponent,
    KpiCardComponent,
    PensionistaCardComponent,
    PensionistaFormModalComponent,
    PensionistaRenewModalComponent,
    PensionistaHistorialModalComponent,
  ],
  templateUrl: './pensionistas-page.component.html',
})
export default class PensionistasPageComponent {
  private service = inject(PensionistaService);

  pensionistasResource = rxResource({ stream: () => this.service.findAll() });

  pensionistas = computed(() => valueOr<RESTPensionista | null>(this.pensionistasResource, null)?.content ?? []);
  activos      = computed(() => this.pensionistas().filter(p => p.active).length);
  sinCreditos  = computed(() => this.pensionistas().filter(p => p.creditsRemaining === 0).length);

  /** La lista ya está cargada completa: se filtra aquí mismo. */
  protected readonly search = signal('');
  protected readonly filter = signal<PensionistaFilter>('all');
  protected readonly filterOptions: { value: PensionistaFilter; label: string }[] = [
    { value: 'all', label: 'Todos' },
    { value: 'active', label: 'Activos' },
    { value: 'no-credits', label: 'Sin créditos' },
  ];
  protected readonly visible = computed(() =>
    this.pensionistas().filter(
      (p) =>
        matchesSearch(`${p.name} ${p.phone ?? ''}`, this.search()) &&
        (this.filter() === 'all' || (this.filter() === 'active' ? p.active : p.creditsRemaining === 0)),
    ),
  );

  showForm     = signal(false);
  editTarget   = signal<Pensionista | null>(null);

  renewTarget  = signal<Pensionista | null>(null);

  historialTarget  = signal<Pensionista | null>(null);

  openCreate() { this.editTarget.set(null); this.showForm.set(true); }
  openEdit(p: Pensionista) { this.editTarget.set(p); this.showForm.set(true); }
  onFormDone() { this.showForm.set(false); this.pensionistasResource.reload(); }

  onRenewDone() { this.renewTarget.set(null); this.pensionistasResource.reload(); }
}
