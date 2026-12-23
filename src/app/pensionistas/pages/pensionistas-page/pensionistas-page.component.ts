import { Component, computed, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';

import { PensionistaService } from '@pensionistas/services/pensionista.service';
import { Pensionista } from '@pensionistas/interfaces/pensionista.interface';
import { PageHeaderComponent } from '@shared/components/page-header/page-header.component';
import { KpiCardComponent } from '@shared/components/kpi-card/kpi-card.component';
import { PensionistaCardComponent } from '@pensionistas/components/pensionista-card/pensionista-card.component';
import { PensionistaFormModalComponent } from '@pensionistas/components/pensionista-form-modal/pensionista-form-modal.component';
import { PensionistaRenewModalComponent } from '@pensionistas/components/pensionista-renew-modal/pensionista-renew-modal.component';
import { PensionistaHistorialModalComponent } from '@pensionistas/components/pensionista-historial-modal/pensionista-historial-modal.component';

@Component({
  selector: 'app-pensionistas-page',
  standalone: true,
  imports: [
    PageHeaderComponent,
    KpiCardComponent,
    PensionistaCardComponent,
    PensionistaFormModalComponent,
    PensionistaRenewModalComponent,
    PensionistaHistorialModalComponent,
  ],
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './pensionistas-page.component.html',
})
export default class PensionistasPageComponent {
  private service = inject(PensionistaService);

  pensionistasResource = rxResource({ stream: () => this.service.findAll() });

  pensionistas = computed(() => this.pensionistasResource.value()?.content ?? []);
  activos      = computed(() => this.pensionistas().filter(p => p.active).length);
  sinCreditos  = computed(() => this.pensionistas().filter(p => p.creditsRemaining === 0).length);

  showForm     = signal(false);
  editTarget   = signal<Pensionista | null>(null);

  showRenew    = signal(false);
  renewTarget  = signal<Pensionista | null>(null);

  showHistorial    = signal(false);
  historialTarget  = signal<Pensionista | null>(null);

  openCreate() { this.editTarget.set(null); this.showForm.set(true); }
  openEdit(p: Pensionista) { this.editTarget.set(p); this.showForm.set(true); }
  onFormDone() { this.showForm.set(false); this.pensionistasResource.reload(); }

  openRenew(p: Pensionista) { this.renewTarget.set(p); this.showRenew.set(true); }
  onRenewDone() { this.showRenew.set(false); this.pensionistasResource.reload(); }

  openHistorial(p: Pensionista) { this.historialTarget.set(p); this.showHistorial.set(true); }
}
