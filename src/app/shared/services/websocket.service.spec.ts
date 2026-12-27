import { provideZonelessChangeDetection, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivationState, Client, IFrame } from '@stomp/stompjs';

import { AuthService, AuthStatus } from '@auth/services/auth.service';
import { WebSocketService } from './websocket.service';

describe('WebSocketService: aviso de conexión', () => {
  const status = signal<AuthStatus>('authenticated');
  const clients: Client[] = [];

  // Sin vi.mock: no reemplaza la librería si otra prueba del mismo proceso ya la cargó
  beforeEach(() => {
    clients.length = 0;
    vi.spyOn(Client.prototype, 'activate').mockImplementation(function (this: Client) {
      this.state = ActivationState.ACTIVE;
      clients.push(this);
    });
    vi.spyOn(Client.prototype, 'deactivate').mockImplementation(async function (this: Client) {
      this.state = ActivationState.INACTIVE;
    });
    vi.spyOn(Client.prototype, 'subscribe').mockReturnValue({ id: '', unsubscribe: () => {} });
  });
  afterEach(() => vi.restoreAllMocks());

  const setup = () => {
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
    const client = clients[0];
    return {
      ws,
      reconnected,
      client: {
        onConnect: () => client.onConnect({} as IFrame),
        onWebSocketClose: () => client.onWebSocketClose({}),
      },
    };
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
