import { inject, Service } from '@angular/core';
import { map, merge, Subject } from 'rxjs';

import { UUID } from '@orders/interfaces/order.interface';
import { WebSocketService, WsOrderEvent } from './websocket.service';

export interface OrderUpdate {
  /** Falta al recuperar la conexión: pudo cambiar cualquiera. */
  orderId?: UUID;
  type: 'created' | 'updated' | 'status' | 'product' | 'reconnected';
  tableId?: number | null;
  orderStatus?: string;
  /** true = evento remoto (otro usuario), false = acción local */
  remote: boolean;
}

const UPDATE_TYPES: Record<WsOrderEvent['type'], OrderUpdate['type']> = {
  ORDER_CREATED: 'created',
  ORDER_UPDATED: 'updated',
  ORDER_STATUS_CHANGED: 'status',
  PRODUCT_SERVED: 'product',
};

/** Avisos de cambios en los pedidos. Son eventos, no estado: por eso son un Observable. */
@Service()
export class OrderSyncService {
  private readonly ws = inject(WebSocketService);
  private readonly local$ = new Subject<OrderUpdate>();

  /** Acciones de este usuario, eventos que llegan por WebSocket y aviso de que la conexión volvió. */
  readonly orderUpdates$ = merge(
    this.local$,
    this.ws.reconnected$.pipe(map((): OrderUpdate => ({ type: 'reconnected', remote: true }))),
    this.ws.orderEvents$.pipe(
      map(
        ({ orderId, type, tableId, orderStatus }): OrderUpdate => ({
          orderId,
          type: UPDATE_TYPES[type],
          tableId,
          orderStatus,
          remote: true,
        }),
      ),
    ),
  );

  notifyOrderCreated(orderId: UUID, tableId?: number | null) {
    this.local$.next({ orderId, type: 'created', tableId, remote: false });
  }

  notifyStatusChange(orderId: UUID) {
    this.local$.next({ orderId, type: 'status', remote: false });
  }

  notifyProductChange(orderId: UUID) {
    this.local$.next({ orderId, type: 'product', remote: false });
  }
}
