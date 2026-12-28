import { DestroyRef, effect, inject, Service, signal, untracked } from '@angular/core';
import { firstValueFrom, Subject } from 'rxjs';
import { Client, IMessage, StompSubscription } from '@stomp/stompjs';
import SockJS from 'sockjs-client';
import { environment } from '@environments/environment';
import { AuthService } from '@auth/services/auth.service';
import { UnitOfMeasure } from '@src/app/inventory/interfaces/inventory.interface';
import { RESTChangeStatusCulqiOrder } from '../interfaces/culqi.interface';

// ── Event types ───────────────────────────────────────────────────

export type WsConnectionStatus = 'connecting' | 'connected' | 'disconnected';

export interface WsOrderEvent {
  type: 'ORDER_CREATED' | 'ORDER_UPDATED' | 'ORDER_STATUS_CHANGED' | 'PRODUCT_SERVED';
  orderId: string;
  tableId: number | null;
  tableNumber: string | null;
  /** A nombre de quién está, si no tiene mesa. */
  customerName?: string | null;
  /** Separación que cobra; sin ella ni mesa, es para llevar. */
  separacionId?: number | null;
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
  /**
   * PRODUCT_CHANGED: se creó, editó o eliminó.
   * SOLD_OUT_CHANGED: alguien cambió el stock o las porciones del día; llega sin producto.
   */
  type: 'PRODUCT_AVAILABILITY' | 'PRODUCT_CHANGED' | 'SOLD_OUT_CHANGED';
  productId: number | null;
  productName: string | null;
  available: boolean | null;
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
  /** Desde cuándo falta la conexión con la sesión abierta; `null` si no falta. */
  readonly offlineSince = signal<Date | null>(null);

  // ── Streams públicos (son eventos, no estado) ──────────────────
  readonly orderEvents$   = new Subject<WsOrderEvent>();
  readonly tableEvents$   = new Subject<WsTableEvent>();
  readonly productEvents$ = new Subject<WsProductEvent>();
  readonly stockEvents$   = new Subject<WsStockEvent>();
  readonly culqiEvents$   = new Subject<RESTChangeStatusCulqiOrder>();
  readonly separacionEvents$ = new Subject<WsSeparacionEvent>();
  /** La conexión volvió tras un corte: los avisos de mientras se perdieron y hay que recargar. */
  readonly reconnected$ = new Subject<void>();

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
    const client: Client = new Client({
      webSocketFactory: () => new SockJS(`${environment.WS_URL}/api/ws`),

      // También corre en cada reconexión, así siempre viaja un token vigente
      beforeConnect: async () => {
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
        const wasOffline = this.offlineSince() !== null;
        this.connectionStatus.set('connected');
        this.offlineSince.set(null);
        this._subscribe();
        if (wasOffline) this.reconnected$.next();
      },

      onStompError: (frame) => {
        console.error('STOMP error:', frame.headers['message']);
      },

      // Único aviso de SockJS: llega al cortarse, si faltan señales del servidor y en cada intento fallido
      onWebSocketClose: () => {
        // Al cerrar sesión se corta a propósito, y puede avisar cuando ya se abrió otra
        if (this.client !== client || !client.active) return;
        this.connectionStatus.set('disconnected');
        this.offlineSince.update((since) => since ?? new Date());
      },

      // El servidor da señales cada 10 s: si faltan dos seguidas la conexión se da por perdida.
      // Las del cliente sobran: el navegador las retrasa en segundo plano
      heartbeatIncoming: 10_000,
      heartbeatOutgoing: 0,
      connectionTimeout: 10_000,

      // Reconexión automática cada 5 segundos
      reconnectDelay: 5000,

      // Silenciar logs en producción
      debug: environment.production ? () => {} : (msg) => console.debug('[WS]', msg),
    });

    this.client = client;
    client.activate();
  }

  private disconnect(): void {
    this.client?.deactivate();
    this.offlineSince.set(null);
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
