import { provideHttpClient, withXhr } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { AuthService } from '@auth/services/auth.service';
import VouchersPageComponent from './vouchers-page.component';

const base = {
  series: 'BBB1', voucherType: 'RECEIPT', issuedAt: '2026-12-24T17:00:00Z', total: 10, totalGravada: 9.05,
  totalIgv: 0.95, igvPercentage: 10.5, currency: 'PEN', pdfUrl: 'http://x/1.pdf', paymentId: 1,
};
const content = [
  { ...base, id: 1, number: '1', status: 'ACCEPTED' },
  { ...base, id: 2, number: '2', status: 'PENDING', pdfUrl: '' },
  { ...base, id: 3, number: '3', status: 'VOIDED', voidReason: 'Error de caja' },
];

describe('VouchersPageComponent', () => {
  const setup = async (manager: boolean) => {
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        provideHttpClient(withXhr()),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: AuthService, useValue: { hasRole: () => manager } },
      ],
    });
    const fixture = TestBed.createComponent(VouchersPageComponent);
    fixture.detectChanges();
    const http = TestBed.inject(HttpTestingController);
    const settle = async () => {
      await new Promise((resolve) => setTimeout(resolve));
      await fixture.whenStable();
    };
    const list = () =>
      http.expectOne((r) => r.method === 'GET' && r.url.endsWith('/vouchers'))
        .flush({ content, totalPages: 1, totalElements: 3 });
    http.expectOne((r) => r.url.endsWith('/settings')).flush({ enabled: true, problem: null });
    list();
    await settle();
    const element: HTMLElement = fixture.nativeElement;
    const button = (text: string) =>
      [...element.querySelectorAll('button')].find((b) => b.textContent!.trim() === text);
    return { http, element, button, settle, list };
  };

  it('no suma lo anulado y solo gerencia puede anular', async () => {
    const { element, button } = await setup(false);
    expect(element.textContent).toContain('S/ 20.00');
    expect(element.textContent).toContain('Error de caja');
    expect(button('Anular')).toBeUndefined();
    expect(button('Reintentar')).toBeDefined();
  });

  it('anula con motivo y muestra el rechazo del servidor', async () => {
    const { http, element, button, settle } = await setup(true);
    button('Anular')!.click();
    await settle();
    const reason = element.querySelector<HTMLTextAreaElement>('#void-reason')!;
    reason.value = 'Venta devuelta';
    reason.dispatchEvent(new Event('input'));
    await settle();
    element.querySelector<HTMLButtonElement>('form button[type=submit]')!.click();
    await settle();
    const request = http.expectOne((r) => r.url.endsWith('/vouchers/1/void'));
    expect(request.request.body).toEqual({ reason: 'Venta devuelta' });
    request.flush({ message: 'Fuera de plazo' }, { status: 400, statusText: 'Bad Request' });
    await settle();
    expect(element.textContent).toContain('Fuera de plazo');
  });

  it('reintenta el comprobante sin confirmar y recarga la lista', async () => {
    const { http, button, settle, list } = await setup(false);
    button('Reintentar')!.click();
    http.expectOne((r) => r.url.endsWith('/vouchers/2/refresh')).flush({});
    await new Promise((resolve) => setTimeout(resolve));
    list();
    await settle();
  });

  it('combina búsqueda, estado y fecha', async () => {
    const { http, element, settle } = await setup(false);
    const status = element.querySelector<HTMLSelectElement>('[aria-label="Filtrar por estado"]')!;
    status.value = 'VOIDED';
    status.dispatchEvent(new Event('change'));
    const dates = element.querySelector<HTMLSelectElement>('[aria-label="Filtrar por fecha"]')!;
    dates.value = 'today';
    dates.dispatchEvent(new Event('change'));
    const search = element.querySelector<HTMLInputElement>('input[type=text]')!;
    search.value = ' ana ';
    search.dispatchEvent(new Event('input'));
    await new Promise((resolve) => setTimeout(resolve, 500));
    const [request] = http
      .match((r) => r.url.endsWith('/vouchers') && r.params.get('q') === 'ana')
      .filter(({ cancelled }) => !cancelled);
    expect(request.request.params.get('status')).toBe('VOIDED');
    expect(request.request.params.get('from')).toBe(request.request.params.get('to'));
    request.flush({ content: [], totalPages: 0, totalElements: 0 });
    await settle();
    expect(element.textContent).toContain('Ningún comprobante coincide');
  });
});
