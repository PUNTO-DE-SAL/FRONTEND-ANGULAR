import { Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { HttpClient } from '@angular/common/http';

import { ShiftService } from '@shifts/services/shift.service';
import { LoadErrorComponent } from '@shared/components/load-error/load-error.component';
import { PageHeaderComponent } from '@shared/components/page-header/page-header.component';
import { ShiftActiveCardComponent } from '@shifts/components/shift-active-card/shift-active-card.component';
import { ShiftHistoryTableComponent } from '@shifts/components/shift-history-table/shift-history-table.component';
import { OpenShiftModalComponent, EmployeeOption } from '@shifts/components/open-shift-modal/open-shift-modal.component';
import { CloseShiftModalComponent } from '@shifts/components/close-shift-modal/close-shift-modal.component';
import { isFirstLoad, valueOr } from '@shared/utils/resource.utils';
import { RESTShift, Shift } from '@shifts/interfaces/shift.interface';
import { environment } from '@environments/environment';
import { PaginationComponent } from '@shared/components/pagination/pagination.component';

@Component({
  selector: 'app-shifts-page',
  imports: [
    LoadErrorComponent,
    PageHeaderComponent,
    PaginationComponent,
    ShiftActiveCardComponent,
    ShiftHistoryTableComponent,
    OpenShiftModalComponent,
    CloseShiftModalComponent,
  ],
  templateUrl: './shifts-page.component.html',
})
export default class ShiftsPageComponent {
  private shiftService = inject(ShiftService);
  private http         = inject(HttpClient);

  currentShiftResource = rxResource({ stream: () => this.shiftService.getCurrentShift() });
  currentShift         = computed(() => valueOr<Shift | null>(this.currentShiftResource, null));

  protected readonly page = signal(1);
  historyResource = rxResource({
    params: () => this.page(),
    stream: ({ params: page }) => this.shiftService.getShifts(page, 10),
  });
  private readonly history = computed(() => valueOr<RESTShift | null>(this.historyResource, null));
  shifts = computed(() => this.history()?.content ?? []);
  /** Mientras llega otra página se mantiene el total anterior. */
  protected readonly totalPages = linkedSignal<number | undefined, number>({
    source: () => this.history()?.totalPages,
    computation: (total, previous) => total ?? previous?.value ?? 1,
  });

  employeesResource = rxResource({
    stream: () => this.http.get<EmployeeOption[]>(
      `${environment.API_URL}/employees/options`
    ),
  });
  employees = computed(() => valueOr<EmployeeOption[]>(this.employeesResource, []));

  protected readonly shiftLoading = computed(() => isFirstLoad(this.currentShiftResource));
  protected readonly historyLoading = computed(() => isFirstLoad(this.historyResource));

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
