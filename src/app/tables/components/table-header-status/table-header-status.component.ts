import { Component, input, model, output } from '@angular/core';

import { TableStatus } from '../../interfaces/table.interface';

@Component({
  selector: 'app-table-header-status',
  templateUrl: './table-header-status.component.html',
})
export class TableHeaderStatusComponent {
  readonly selectedStatus = model<TableStatus | null>(null);
  readonly canCreate = input(false);
  readonly create = output<void>();
  protected readonly tableStatus = TableStatus;
}
