import { Component, computed, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { HttpClient } from '@angular/common/http';

import { ShiftService } from '@shifts/services/shift.service';
import { PageHeaderComponent } from '@shared/components/page-header/page-header.component';
import { ShiftActiveCardComponent } from '@shifts/components/shift-active-card/shift-active-card.component';
import { ShiftHistoryTableComponent } from '@shifts/components/shift-history-table/shift-history-table.component';
import { OpenShiftModalComponent, EmployeeOption } from '@shifts/components/open-shift-modal/open-shift-modal.component';
import { CloseShiftModalComponent } from '@shifts/components/close-shift-modal/close-shift-modal.component';
import { environment } from '@environments/environment';

@Component({
  selector: 'app-shifts-page',
  standalone: true,
  imports: [
    PageHeaderComponent,
    ShiftActiveCardComponent,
    ShiftHistoryTableComponent,
    OpenShiftModalComponent,
    CloseShiftModalComponent,
  ],
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './shifts-page.component.html',
})
export default class ShiftsPageComponent {
  private shiftService = inject(ShiftService);
  private http         = inject(HttpClient);

  currentShiftResource = rxResource({ stream: () => this.shiftService.getCurrentShift() });
  currentShift         = computed(() => this.currentShiftResource.value() ?? null);

  historyResource = rxResource({ stream: () => this.shiftService.getShifts(1, 20) });
  shifts          = computed(() => this.historyResource.value()?.content ?? []);

  employeesResource = rxResource({
    stream: () => this.http.get<EmployeeOption[]>(
      `${environment.API_URL}/employees/options`
    ),
  });
  employees = computed(() => this.employeesResource.value() ?? []);

  showOpenModal  = signal(false);
  showCloseModal = signal(false);

  onShiftOpened() {
    this.showOpenModal.set(false);
    this.currentShiftResource.reload();
    this.historyResource.reload();
  }

  onShiftClosed() {
    this.showCloseModal.set(false);
    this.currentShiftResource.reload();
    this.historyResource.reload();
  }
}
