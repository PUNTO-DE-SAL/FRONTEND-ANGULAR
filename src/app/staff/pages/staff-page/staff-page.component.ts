import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';

import { ListStateComponent } from '@shared/components/list-state/list-state.component';
import { PageHeaderComponent } from '@shared/components/page-header/page-header.component';
import { errorMessage } from '@shared/utils/http-error.utils';
import { valueOr } from '@shared/utils/resource.utils';
import { StaffFormModalComponent } from '../../components/staff-form-modal/staff-form-modal.component';
import { STAFF_ROLE_LABELS, StaffMember } from '../../interfaces/staff.interface';
import { StaffService } from '../../services/staff.service';

@Component({
  selector: 'app-staff-page',
  imports: [DatePipe, ListStateComponent, PageHeaderComponent, StaffFormModalComponent],
  templateUrl: './staff-page.component.html',
})
export default class StaffPageComponent {
  private readonly service = inject(StaffService);

  protected readonly roleLabels = STAFF_ROLE_LABELS;

  protected readonly staffResource = rxResource({ stream: () => this.service.findAll() });
  protected readonly staff = computed(() => valueOr<StaffMember[]>(this.staffResource, []));
  protected readonly loadError = computed(() => {
    const error = this.staffResource.error();
    return error ? errorMessage(error, 'Error al cargar el personal.') : null;
  });

  /** Cuenta abierta en el formulario; `null` es una nueva y `undefined`, ninguna. */
  protected readonly editing = signal<StaffMember | null | undefined>(undefined);

  protected onSaved() {
    this.editing.set(undefined);
    this.staffResource.reload();
  }
}
