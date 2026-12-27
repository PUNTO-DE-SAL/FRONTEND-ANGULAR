import { provideHttpClient, withInterceptors, withXhr } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideZonelessChangeDetection, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { EMPTY } from 'rxjs';

import { ServerWakeService } from '@shared/services/server-wake.service';
import { OrderSyncService } from '@shared/services/order-sync.service';
import { connectionInterceptor } from '@shared/components/interceptors/connection.interceptor';
import { WebSocketService } from '@shared/services/websocket.service';
import { BillingSettingsService } from '@vouchers/services/billing-settings.service';
import { PaymentCheckoutComponent } from './payment-checkout.component';

const QR = 'data:image/png;base64,iVBORw0KGgo=';

describe('PaymentCheckoutComponent: Yape y Plin directos', () => {
  const notifyStatusChange = vi.fn();
  beforeEach(() => notifyStatusChange.mockClear());

  const setup = async (image: string | null, billing: object | null = null) => {
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        provideHttpClient(withXhr(), withInterceptors([connectionInterceptor])),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: BillingSettingsService, useValue: { settings: signal(billing) } },
        { provide: WebSocketService, useValue: { culqiEvents$: EMPTY } },
        { provide: ServerWakeService, useValue: { ready: () => true } },
        { provide: OrderSyncService, useValue: { notifyStatusChange } },
      ],
    });
    const fixture = TestBed.createComponent(PaymentCheckoutComponent);
    // Por debajo del mínimo de Culqi: el cobro directo no tiene ese límite
    fixture.componentRef.setInput('order', { id: 'pedido-1', tableId: 5 });
    fixture.componentRef.setInput('paymentRequest', { amount: 3, description: 'Orden' });
    const http = TestBed.inject(HttpTestingController);
    const element: HTMLElement = fixture.nativeElement;
    const click = async (text: string) => {
      const button = [...element.querySelectorAll('button')].find((b) =>
        b.textContent?.includes(text),
      );
      button!.click();
      await fixture.whenStable();
    };
    fixture.detectChanges();
    /** Al elegir efectivo se consulta si hay un turno abierto. */
    const chooseCash = async (shift: object | null = { id: 1, status: 'OPEN' }) => {
      [...element.querySelectorAll('button')].find((b) => b.textContent?.includes('Efectivo'))!.click();
      fixture.detectChanges();
      http.expectOne((r) => r.url.endsWith('/shifts/current')).flush(shift);
      await fixture.whenStable();
    };
    const showQr = async (type: string, label: string) => {
      await click(label);
      const button = [...element.querySelectorAll('button')].find((b) =>
        b.textContent?.includes(`Mostrar QR de ${label}`),
      );
      button!.click();
      fixture.detectChanges();
      http.expectOne((r) => r.url.endsWith(`/payments/wallet-qr/${type}`)).flush({ image });
      await fixture.whenStable();
    };
    return { fixture, http, element, click, showQr, chooseCash };
  };

  it.each([
    ['YAPE', 'Yape'],
    ['PLIN', 'Plin'],
  ])('%s: muestra su QR y registra el pago solo cuando el cajero confirma', async (type, label) => {
    const { fixture, http, element, click, showQr } = await setup(QR);
    const paid = vi.fn();
    fixture.componentInstance.manualPaid.subscribe(paid);

    await showQr(type, label);
    expect(element.querySelector(`img[alt="QR de ${label} del negocio"]`)?.getAttribute('src')).toBe(QR);
    http.expectNone((r) => r.method === 'POST');

    await click('Ya recibí el pago');
    const request = http.expectOne((r) => r.method === 'POST' && r.url.endsWith('/payments'));
    expect(request.request.body).toMatchObject({
      orderId: 'pedido-1',
      paymentType: type,
      customerId: null,
    });
    request.flush({ id: 9, amount: 300, paymentType: type, state: 'paid' });

    await vi.waitFor(() => expect(element.textContent).toContain('¡Pago Registrado!'));
    expect(paid).toHaveBeenCalledOnce();
    http.verify();
  });

  it('ofrece emitir la boleta al terminar el cobro y luego muestra su PDF', async () => {
    const enabled = { enabled: true, problem: null, invoiceSeries: '' };
    const { http, element, click, chooseCash } = await setup(QR, enabled);
    await chooseCash();
    element.querySelector<HTMLButtonElement>('.pds-modal-footer .pds-btn-primary')!.click();
    http
      .expectOne((r) => r.method === 'POST' && r.url.endsWith('/payments'))
      .flush({ id: 9, amount: 300, paymentType: 'CASH', state: 'paid', order: { productOrders: [] } });
    await vi.waitFor(() => expect(element.textContent).toContain('Generar boleta'));

    [...element.querySelectorAll('button')].find((b) => b.textContent?.includes('Generar boleta'))!.click();
    await vi.waitFor(() => expect(element.querySelector('app-create-voucher-modal')).toBeTruthy());
    http.expectOne((r) => r.url.endsWith('/vouchers/settings')).flush(enabled);
    await vi.waitFor(() =>
      expect(element.querySelector<HTMLButtonElement>('app-create-voucher-modal .pds-btn-primary.btn-sm:not([disabled])')).toBeTruthy(),
    );
    element.querySelector<HTMLButtonElement>('app-create-voucher-modal .pds-modal-footer .pds-btn-primary')!.click();
    http.expectOne((r) => r.method === 'POST' && r.url.endsWith('/vouchers')).flush({
      id: 1, series: 'B001', number: '7', voucherType: 'RECEIPT', status: 'SENT', pdfUrl: 'http://x/1.pdf',
    });
    await vi.waitFor(() => expect(element.textContent).toContain('Boleta B001-000007 emitida'));
    await click('Cerrar');
    expect(element.querySelector('a[href="http://x/1.pdf"]')).toBeTruthy();
    expect(element.textContent).not.toContain('Generar boleta');
  });

  it('ofrece Yape, Plin y efectivo, sin Culqi', async () => {
    const { element } = await setup(QR);
    const options = [...element.querySelectorAll('button[aria-pressed]')];
    expect(options.map((b) => b.textContent?.trim())).toEqual(['Yape', 'Plin', 'Efectivo']);
    expect(element.textContent).not.toContain('Culqi');
  });

  it('sin QR cargado avisa y permite cobrar con el impreso', async () => {
    const { http, element, click, showQr } = await setup(null);
    await showQr('YAPE', 'Yape');
    expect(element.textContent).toContain('usa el impreso en caja');
    await click('Ya recibí el pago');
    http.expectOne((r) => r.method === 'POST' && r.url.endsWith('/payments'));
  });

  it('si el registro falla, muestra el motivo y no lo da por pagado', async () => {
    const { http, element, click, showQr } = await setup(QR);
    await showQr('YAPE', 'Yape');
    await click('Ya recibí el pago');
    http
      .expectOne((r) => r.method === 'POST')
      .flush({ message: 'El pedido ya está pagado' }, { status: 409, statusText: 'Conflict' });
    await vi.waitFor(() => expect(element.textContent).toContain('El pedido ya está pagado'));
    expect(element.textContent).not.toContain('¡Pago Registrado!');
  });

  it('no deja cobrar en efectivo sin un turno abierto, y sí con uno', async () => {
    for (const shift of [null, { id: 1, status: 'OPEN' }]) {
      TestBed.resetTestingModule();
      const { element, chooseCash } = await setup(QR);
      await chooseCash(shift);
      const pay = element.querySelector<HTMLButtonElement>('.pds-modal-footer .pds-btn-primary')!;
      expect(pay.disabled).toBe(shift === null);
      expect(element.textContent?.includes('No hay un turno de caja abierto')).toBe(shift === null);
    }
  });

  it('sin respuesta no sabe si se cobró: lo avisa y vuelve a cargar el pedido', async () => {
    const { http, element, click, showQr } = await setup(QR);
    await showQr('YAPE', 'Yape');
    await click('Ya recibí el pago');
    http.expectOne((r) => r.method === 'POST').error(new ProgressEvent('timeout'));
    await vi.waitFor(() => expect(element.textContent).toContain('no sabemos si se guardó'));
    expect(notifyStatusChange).toHaveBeenCalledWith('pedido-1');
  });
});
