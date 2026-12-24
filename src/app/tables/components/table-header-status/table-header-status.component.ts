import { Component, model } from '@angular/core';

import { TableStatus } from '../../interfaces/table.interface';

@Component({
  selector: 'app-table-header-status',
  templateUrl: './table-header-status.component.html',
})
export class TableHeaderStatusComponent {
  readonly selectedStatus = model<TableStatus | null>(null);
  protected readonly tableStatus = TableStatus;
}
