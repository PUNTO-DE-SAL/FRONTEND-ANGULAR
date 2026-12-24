import { DestroyRef, effect, inject, Service, signal, untracked } from '@angular/core';
import { firstValueFrom, Subject } from 'rxjs';
import { Client, IMessage, StompSubscription } from '@stomp/stompjs';
import SockJS from 'sockjs-client';
import { environment } from '@environments/environment';
import { AuthService } from '@auth/services/auth.service';
import { UnitOfMeasure } from '@src/app/inventory/interfaces/inventory.interface';
import { RESTChangeStatusCulqiOrder } from '../interfaces/culqi.interface';

// ── Event types ───────────────────────────────────────────────────

export type WsConnectionStatus = 'connecting' | 'connected' | 'disconnected' | 'error';

export interface WsOrderEvent {
  type: 'ORDER_CREATED' | 'ORDER_UPDATED' | 'ORDER_STATUS_CHANGED' | 'PRODUCT_SERVED';
  orderId: string;
  tableId: number | null;
  tableNumber: string | null;
  /** A nombre de quién está, si no tiene mesa. */
  customerName?: string | null;
  orderStatus: string;
  timestamp: string;
}

export interface WsTableEvent {
  /** TABLES_CHANGED: se creó, editó o eliminó una mesa; llega sin estado. */
  type: 'TABLE_STATUS_CHANGED' | 'TABLES_CHANGED';
  tableId: number;
  tableNumber: string;
  tableStatus: string | null;
  timestamp: string;
}

export interface WsProductEvent {
  /** PRODUCT_CHANGED: se creó, editó o eliminó. */
  type: 'PRODUCT_AVAILABILITY' | 'PRODUCT_CHANGED';
  productId: number;
  productName: string;
  available: boolean;
  timestamp: string;
  updatedBy?: string;
}

export interface WsStockEvent {
  type: 'STOCK_LOW';
  inventoryId: number;
  name: string;
  quantity: number;
  unitOfMeasure: UnitOfMeasure;
}

export interface WsSeparacionEvent {
  separacionId: number;
  status: string;
}

// ── Service ───────────────────────────────────────────────────────

@Service()
export class WebSocketService {
  private readonly auth = inject(AuthService);

  private client?: Client;
  private subscriptions: StompSubscription[] = [];

  readonly connectionStatus = signal<WsConnectionStatus>('disconnected');

  // ── Streams públicos (son eventos, no estado) ──────────────────
  readonly orderEvents$   = new Subject<WsOrderEvent>();
  readonly tableEvents$   = new Subject<WsTableEvent>();
  readonly productEvents$ = new Subject<WsProductEvent>();
  readonly stockEvents$   = new Subject<WsStockEvent>();
  readonly culqiEvents$   = new Subject<RESTChangeStatusCulqiOrder>();
  readonly separacionEvents$ = new Subject<WsSeparacionEvent>();
  /** La conexión volvió tras un corte: los avisos de mientras se perdieron y hay que recargar. */
  readonly reconnected$ = new Subject<void>();
  private wasConnected = false;

  constructor() {
    // El servidor exige sesión: conectar al iniciarla y cortar al cerrarla
    effect(() => {
      const authenticated = this.auth.authStatus() === 'authenticated';
      untracked(() => (authenticated ? this.connect() : this.disconnect()));
    });
    inject(DestroyRef).onDestroy(() => this.disconnect());
  }

  // ── Conexión ────────────────────────────────────────────────────

  private connect(): void {
    if (this.client?.active) return;

    this.connectionStatus.set('connecting');

    /**
     * Usar @stomp/stompjs Client moderno (no el CompatClient deprecado).
     * webSocketFactory retorna un SockJS que maneja fallbacks automáticamente.
     */
    this.client = new Client({
      webSocketFactory: () => new SockJS(`${environment.WS_URL}/api/ws`),

      // También corre en cada reconexión, así siempre viaja un token vigente
      beforeConnect: async (client) => {
        if (this.auth.isAccessTokenExpiringSoon()) {
          try {
            const renewed = await firstValueFrom(this.auth.refreshAccessToken());
            if (!renewed) this.auth.invalidateFromExternal();
          } catch {
            // Sin red: el siguiente reintento volverá a probar
          }
        }
        client.connectHeaders = {
          Authorization: `Bearer ${this.auth.getAccessToken() ?? ''}`,
        };
      },

      onConnect: () => {
        this.connectionStatus.set('connected');
        this._subscribe();
        if (this.wasConnected) this.reconnected$.next();
        this.wasConnected = true;
      },

      onStompError: (frame) => {
        console.error('STOMP error:', frame.headers['message']);
        this.connectionStatus.set('error');
      },

      onDisconnect: () => this.connectionStatus.set('disconnected'),

      onWebSocketError: (evt) => {
        console.warn('WebSocket error:', evt);
        this.connectionStatus.set('error');
      },

      // Reconexión automática cada 5 segundos
      reconnectDelay: 5000,

      // Silenciar logs en producción
      debug: environment.production ? () => {} : (msg) => console.debug('[WS]', msg),
    });

    this.client.activate();
  }

  private disconnect(): void {
    this.client?.deactivate();
    this.wasConnected = false;
    this.subscriptions = [];
    this.connectionStatus.set('disconnected');
  }

  // ── Privados ─────────────────────────────────────────────────────

  private _subscribe(): void {
    // Limpiar suscripciones previas
    this.subscriptions.forEach(s => s.unsubscribe());
    this.subscriptions = [];

    const sub = (dest: string, handler: (msg: IMessage) => void) => {
      if (this.client) this.subscriptions.push(this.client.subscribe(dest, handler));
    };

    sub('/topic/orders',      msg => this._emit(msg.body, this.orderEvents$));
    sub('/topic/tables',      msg => this._emit(msg.body, this.tableEvents$));
    sub('/topic/products',    msg => this._emit(msg.body, this.productEvents$));
    sub('/topic/inventory',   msg => this._emit(msg.body, this.stockEvents$));
    sub('/topic/separaciones', msg => this._emit(msg.body, this.separacionEvents$));
    sub('/topic/culqi-order', msg => this._emit(msg.body, this.culqiEvents$));
  }

  private _emit<T>(body: string, subject: Subject<T>): void {
    try {
      subject.next(JSON.parse(body) as T);
    } catch {
      // ignorar mensajes malformados
    }
  }
}
