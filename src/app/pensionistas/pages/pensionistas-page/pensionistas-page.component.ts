import { Component, computed, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';

import { PensionistaService } from '@pensionistas/services/pensionista.service';
import { Pensionista, RESTPensionista } from '@pensionistas/interfaces/pensionista.interface';
import { LoadErrorComponent } from '@shared/components/load-error/load-error.component';
import { isFirstLoad, valueOr } from '@shared/utils/resource.utils';
import { PageHeaderComponent } from '@shared/components/page-header/page-header.component';
import { KpiCardComponent } from '@shared/components/kpi-card/kpi-card.component';
import { PensionistaCardComponent } from '@pensionistas/components/pensionista-card/pensionista-card.component';
import { PensionistaFormModalComponent } from '@pensionistas/components/pensionista-form-modal/pensionista-form-modal.component';
import { PensionistaRenewModalComponent } from '@pensionistas/components/pensionista-renew-modal/pensionista-renew-modal.component';
import { PensionistaHistorialModalComponent } from '@pensionistas/components/pensionista-historial-modal/pensionista-historial-modal.component';
import { SkeletonComponent } from '@shared/components/skeleton/skeleton.component';
import { matchesSearch } from '@shared/utils/search.utils';
import { ConfirmDialogComponent } from '@shared/components/confirm-dialog/confirm-dialog.component';
import { errorMessage } from '@shared/utils/http-error.utils';
import { firstValueFrom } from 'rxjs';

type PensionistaFilter = 'all' | 'active' | 'no-credits';

@Component({
  selector: 'app-pensionistas-page',
  imports: [
    SkeletonComponent,
    LoadErrorComponent,
    PageHeaderComponent,
    ConfirmDialogComponent,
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

  protected readonly isLoading = computed(() => isFirstLoad(this.pensionistasResource));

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

  protected readonly deactivateTarget = signal<Pensionista | null>(null);
  protected readonly deactivating = signal(false);
  protected readonly deactivateError = signal<string | null>(null);

  protected askDeactivate(pensionista: Pensionista) {
    this.deactivateError.set(null);
    this.deactivateTarget.set(pensionista);
  }

  protected async deactivate({ id }: Pensionista) {
    this.deactivating.set(true);
    try {
      await firstValueFrom(this.service.deactivate(id));
      this.deactivateTarget.set(null);
      this.pensionistasResource.reload();
    } catch (error) {
      this.deactivateError.set(errorMessage(error, 'No se pudo desactivar al pensionista'));
    } finally {
      this.deactivating.set(false);
    }
  }

  openCreate() { this.editTarget.set(null); this.showForm.set(true); }
  openEdit(p: Pensionista) { this.editTarget.set(p); this.showForm.set(true); }
  onFormDone() { this.showForm.set(false); this.pensionistasResource.reload(); }

  onRenewDone() { this.renewTarget.set(null); this.pensionistasResource.reload(); }
}
