import { inject, Service } from '@angular/core';
import { map } from 'rxjs';

import { WebSocketService } from './websocket.service';

export interface TableUpdate {
  tableId: number;
  tableStatus: string;
  remote: boolean;
}

/** Cambios de estado de las mesas que avisa el servidor. */
@Service()
export class TableSyncService {
  readonly tableUpdates$ = inject(WebSocketService).tableEvents$.pipe(
    map(({ tableId, tableStatus }): TableUpdate => ({ tableId, tableStatus, remote: true })),
  );
}
