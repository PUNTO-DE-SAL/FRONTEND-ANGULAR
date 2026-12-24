import { provideHttpClient, withXhr } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { EMPTY } from 'rxjs';

import { AuthService } from '@auth/services/auth.service';
import { NotificationService } from '@shared/services/notification.service';
import { WebSocketService } from '@shared/services/websocket.service';
import { OrderViewComponent } from './order-view.component';

const ACTIONS = ['Procesar Pago', 'Marcar entregado', 'Modificar', 'Ver Pago', 'Cancelar pedido'];

describe('OrderViewComponent', () => {
  const setup = async (orderStatus: string, role: string, isAtm: boolean) => {
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        provideHttpClient(withXhr()),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: WebSocketService, useValue: { orderEvents$: EMPTY, reconnected$: EMPTY, culqiEvents$: EMPTY } },
        { provide: NotificationService, useValue: { showError: vi.fn() } },
        { provide: AuthService, useValue: { hasRole: (...roles: string[]) => roles.includes(role) } },
      ],
    });
    const fixture = TestBed.createComponent(OrderViewComponent);
    fixture.componentRef.setInput('activeOrder', {
      id: 'pedido-1', tableId: 5, orderStatus, totalPrice: 10, productOrders: [], createdAt: new Date(),
    });
    fixture.componentRef.setInput('isAtm', isAtm);
    fixture.detectChanges();
    const http = TestBed.inject(HttpTestingController);
    for (const request of http.match((r) => r.method === 'GET')) request.flush(null);
    await fixture.whenStable();

    const element: HTMLElement = fixture.nativeElement;
    const buttons = () => [...element.querySelectorAll('button')];
    const click = async (text: string, last = false) => {
      const found = buttons().filter((b) => b.textContent?.includes(text));
      found.at(last ? -1 : 0)!.click();
      await fixture.whenStable();
    };
    const actions = () =>
      ACTIONS.filter((text) => buttons().some((b) => b.textContent?.trim() === text));
    return { fixture, http, element, click, actions };
  };

  it.each([
    ['PENDING', 'MESERO', false, ['Modificar']],
    ['READY', 'MESERO', false, ['Marcar entregado', 'Modificar']],
    ['DELIVERED', 'MESERO', false, ['Modificar']],
    ['READY', 'CAJERO', true, ['Marcar entregado', 'Cancelar pedido']],
    ['DELIVERED', 'CAJERO', true, ['Procesar Pago', 'Cancelar pedido']],
    ['DELIVERED', 'MESERO', true, []],
    ['READY', 'COCINERO', true, []],
    ['PAID', 'CAJERO', true, ['Ver Pago']],
    ['CANCELLED', 'CAJERO', true, []],
  ])('%s visto por %s (caja: %s)', async (status, role, isAtm, expected) => {
    expect((await setup(status, role, isAtm)).actions()).toEqual(expected);
  });

  it('cancela solo con motivo', async () => {
    const { fixture, http, element, click } = await setup('PENDING', 'CAJERO', true);
    const closed = vi.fn();
    fixture.componentInstance.closeModal.subscribe(closed);

    await click('Cancelar pedido');
    await click('Cancelar pedido', true);
    http.expectNone((r) => r.method === 'PATCH');

    const reason = element.querySelector('textarea')!;
    reason.value = ' Se retiraron ';
    reason.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    await click('Cancelar pedido', true);

    const request = await vi.waitFor(() => http.expectOne((r) => r.method === 'PATCH'));
    expect(request.request.body).toEqual({
      orderId: 'pedido-1', status: 'CANCELLED', reason: 'Se retiraron',
    });
    request.flush({});
    await vi.waitFor(() => expect(closed).toHaveBeenCalled());
  });
});
