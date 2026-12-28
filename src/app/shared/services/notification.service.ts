import { inject, Service, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AuthService } from '@auth/services/auth.service';
import { UNIT_OF_MEASURE_SYMBOLS } from '@src/app/inventory/interfaces/inventory.interface';
import { WebSocketService } from './websocket.service';
import { orderPlace } from '@orders/utils/order-place.pipe';

export type NotificationType = 'success' | 'info' | 'warning' | 'error';

export interface AppNotification {
  id: string;
  type:      NotificationType;
  icon:      string;
  title:     string;
  message:   string;
  timestamp: Date;
  /** ms hasta que se cierre automáticamente. 0 = no se cierra solo. */
  duration:  number;
}

const DURATION = {
  short:  4_000,
  normal: 6_000,
  long:   8_000,
  stock:  20_000,
};

@Service()
export class NotificationService {
  private ws = inject(WebSocketService);
  private auth = inject(AuthService);

  readonly notifications = signal<AppNotification[]>([]);

  constructor() {
    this._listenOrders();
    this._listenTables();
    this._listenProducts();
    this._listenStock();
    this.ws.reconnected$.pipe(takeUntilDestroyed()).subscribe(() =>
      this.add({
        type: 'success', icon: 'fa-solid fa-wifi', title: 'Conexión recuperada',
        message: 'La información se está actualizando', duration: DURATION.normal,
      }),
    );
  }

  // ── API pública ──────────────────────────────────────────────────

  add(notif: Omit<AppNotification, 'id' | 'timestamp'>): void {
    const entry: AppNotification = {
      ...notif,
      id:        crypto.randomUUID(),
      timestamp: new Date(),
    };

    this.notifications.update(list => [entry, ...list].slice(0, 6)); // max 6 visibles

    if (entry.duration > 0) {
      setTimeout(() => this.dismiss(entry.id), entry.duration);
    }
  }

  dismiss(id: string): void {
    this.notifications.update(list => list.filter(n => n.id !== id));
  }

  /** Aviso de que una acción de este usuario falló. */
  showError(title: string, message: string): void {
    this.add({ type: 'error', icon: 'fa-solid fa-circle-exclamation', title, message, duration: DURATION.long });
  }

  showSuccess(title: string, message: string): void {
    this.add({ type: 'success', icon: 'fa-solid fa-circle-check', title, message, duration: DURATION.long });
  }

  // ── Escuchas de WebSocket (solo eventos remotos) ─────────────────

  private _listenOrders(): void {
    this.ws.orderEvents$.pipe(takeUntilDestroyed()).subscribe(ev => {
      switch (ev.type) {

        case 'ORDER_CREATED':
          this.add({
            type:     'info',
            icon:     'fa-solid fa-receipt',
            title:    'Nueva orden',
            message:  orderPlace(ev),
            duration: DURATION.normal,
          });
          break;

        case 'ORDER_UPDATED':
          this.add({
            type:     'info',
            icon:     'fa-solid fa-pen-to-square',
            title:    'Pedido modificado',
            message:  orderPlace(ev),
            duration: DURATION.normal,
          });
          break;

        case 'ORDER_STATUS_CHANGED':
          this._orderStatusNotif(orderPlace(ev), ev.orderStatus);
          break;

        case 'PRODUCT_SERVED':
          this.add({
            type:     'info',
            icon:     'fa-solid fa-bowl-food',
            title:    'Plato preparado',
            message:  orderPlace(ev),
            duration: DURATION.short,
          });
          break;
      }
    });
  }

  private _orderStatusNotif(place: string, status: string): void {
    switch (status?.toUpperCase()) {
      case 'PREPARING':
        this.add({ type: 'info',    icon: 'fa-solid fa-fire',         title: 'En preparación',   message: place, duration: DURATION.short  }); break;
      case 'READY':
        this.add({ type: 'success', icon: 'fa-solid fa-circle-check', title: '¡Pedido listo!',   message: `${place} — listo para servir`, duration: DURATION.long  }); break;
      case 'PAID':
        this.add({ type: 'success', icon: 'fa-solid fa-credit-card',  title: 'Pago recibido',    message: place, duration: DURATION.normal }); break;
      case 'DELIVERED':
        this.add({ type: 'success', icon: 'fa-solid fa-bell-concierge', title: 'Pedido entregado', message: `${place} — por cobrar`, duration: DURATION.short  }); break;
      case 'CANCELLED':
        this.add({ type: 'error',   icon: 'fa-solid fa-ban',          title: 'Orden cancelada',  message: place, duration: DURATION.normal }); break;
    }
  }

  private _listenTables(): void {
    this.ws.tableEvents$.pipe(takeUntilDestroyed()).subscribe(ev => {
      const table = `Mesa ${ev.tableNumber}`;

      switch (ev.tableStatus?.toUpperCase()) {
        case 'OCCUPIED':
          this.add({ type: 'warning', icon: 'fa-solid fa-chair',  title: 'Mesa ocupada',    message: table, duration: DURATION.short  }); break;
        case 'AVAILABLE':
          this.add({ type: 'success', icon: 'fa-solid fa-table',  title: 'Mesa disponible', message: table, duration: DURATION.short  }); break;
        case 'RESERVED':
          this.add({ type: 'info',    icon: 'fa-solid fa-clock',  title: 'Mesa reservada',  message: table, duration: DURATION.short  }); break;
      }
    });
  }

  /** Solo para quien maneja el inventario. Se queda más tiempo: hay que actuar. */
  private _listenStock(): void {
    this.ws.stockEvents$.pipe(takeUntilDestroyed()).subscribe(({ name, quantity, unitOfMeasure }) => {
      if (!this.auth.hasRole('GERENTE', 'COCINERO')) return;
      this.add({
        type:     quantity > 0 ? 'warning' : 'error',
        icon:     'fa-solid fa-triangle-exclamation',
        title:    quantity > 0 ? 'Queda poco stock' : 'Se agotó',
        message:  quantity > 0 ? `${name}: ${quantity} ${UNIT_OF_MEASURE_SYMBOLS[unitOfMeasure]}` : name,
        duration: DURATION.stock,
      });
    });
  }

  private _listenProducts(): void {
    this.ws.productEvents$.pipe(takeUntilDestroyed()).subscribe(ev => {
      if (ev.type !== 'PRODUCT_AVAILABILITY' || !ev.productName) return;
      if (ev.available) {
        this.add({ type: 'success', icon: 'fa-solid fa-circle-check', title: 'Disponible',      message: ev.productName, duration: DURATION.short  });
      } else {
        this.add({ type: 'warning', icon: 'fa-solid fa-circle-xmark', title: 'Sin disponibilidad', message: ev.productName, duration: DURATION.normal });
      }
    });
  }
}
