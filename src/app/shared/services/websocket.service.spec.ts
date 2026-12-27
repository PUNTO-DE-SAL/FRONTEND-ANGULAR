import { provideZonelessChangeDetection, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { AuthService, AuthStatus } from '@auth/services/auth.service';
import { WebSocketService } from './websocket.service';

interface FakeClient {
  active: boolean;
  onConnect(): void;
  onWebSocketClose(): void;
}
const clients = vi.hoisted(() => [] as FakeClient[]);

vi.mock('@stomp/stompjs', () => ({
  Client: class {
    active = false;
    constructor(config: object) {
      Object.assign(this, config);
      clients.push(this as unknown as FakeClient);
    }
    activate() { this.active = true; }
    deactivate() { this.active = false; }
    subscribe() { return { unsubscribe: () => {} }; }
  },
}));

describe('WebSocketService: aviso de conexión', () => {
  const status = signal<AuthStatus>('authenticated');

  const setup = () => {
    clients.length = 0;
    status.set('authenticated');
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        { provide: AuthService, useValue: { authStatus: status } },
      ],
    });
    const ws = TestBed.inject(WebSocketService);
    const reconnected = vi.fn();
    ws.reconnected$.subscribe(reconnected);
    TestBed.tick();
    return { ws, reconnected, client: clients[0] };
  };

  it('al cortarse avisa desde cuándo y al volver pide recargar', () => {
    const { ws, reconnected, client } = setup();
    client.onConnect();
    expect(ws.offlineSince()).toBeNull();
    expect(reconnected).not.toHaveBeenCalled();

    client.onWebSocketClose();
    const since = ws.offlineSince();
    expect(since).not.toBeNull();
    expect(ws.connectionStatus()).toBe('disconnected');
    client.onWebSocketClose(); // Un reintento fallido no reinicia la hora
    expect(ws.offlineSince()).toBe(since);

    client.onConnect();
    expect(ws.offlineSince()).toBeNull();
    expect(reconnected).toHaveBeenCalledOnce();
  });

  it('abrir la app sin conexión también avisa y recarga al conectar', () => {
    const { ws, reconnected, client } = setup();
    client.onWebSocketClose();
    expect(ws.offlineSince()).not.toBeNull();
    client.onConnect();
    expect(reconnected).toHaveBeenCalledOnce();
  });

  it('cerrar sesión no es un corte, aunque el cierre llegue tras volver a entrar', () => {
    const { ws, client } = setup();
    client.onConnect();
    status.set('not-authenticated');
    TestBed.tick();
    client.onWebSocketClose();
    expect(ws.offlineSince()).toBeNull();

    status.set('authenticated');
    TestBed.tick();
    client.onWebSocketClose();
    expect(ws.offlineSince()).toBeNull();
  });
});
