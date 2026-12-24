import { inject, Service } from '@angular/core';
import { map } from 'rxjs';

import { WebSocketService } from './websocket.service';

export interface TableUpdate {
  tableId: number;
  tableStatus: string | null;
  remote: boolean;
}

/** Cambios en las mesas (estado, altas, ediciones y bajas) que avisa el servidor. */
@Service()
export class TableSyncService {
  readonly tableUpdates$ = inject(WebSocketService).tableEvents$.pipe(
    map(({ tableId, tableStatus }): TableUpdate => ({ tableId, tableStatus, remote: true })),
  );
}
