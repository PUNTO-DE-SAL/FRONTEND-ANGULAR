import { provideHttpClient, withXhr } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { AuthService } from '@auth/services/auth.service';
import { VoucherAlertComponent } from './voucher-alert.component';

const base = { series: 'B001', voucherType: 'RECEIPT', total: 20, sunatMessage: null };
const pending = { ...base, id: 1, number: '7', status: 'PENDING', paymentId: 4 };
const rejected = { ...base, id: 2, number: '8', status: 'REJECTED', paymentId: 5, sunatMessage: 'DNI inválido' };

describe('VoucherAlertComponent', () => {
  const setup = (canIssue: boolean) => {
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        provideHttpClient(withXhr()),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: { hasRole: () => canIssue } },
      ],
    });
    const fixture = TestBed.createComponent(VoucherAlertComponent);
    fixture.detectChanges();
    const http = TestBed.inject(HttpTestingController);
    const element: HTMLElement = fixture.nativeElement;
    const button = (text: string) =>
      [...element.querySelectorAll('button')].find((b) => b.textContent!.trim() === text)!;
    const list = async (vouchers: object[]) => {
      await vi.waitFor(() => http.expectOne((r) => r.url.endsWith('/vouchers/unresolved')).flush(vouchers));
      await fixture.whenStable();
    };
    return { fixture, http, element, button, list };
  };

  it('lista los pendientes y reintenta el que quedó sin confirmar', async () => {
    const { fixture, http, element, button, list } = setup(true);
    const resolved = vi.fn();
    fixture.componentInstance.resolved.subscribe(resolved);
    await list([pending, rejected]);
    expect(element.textContent).toContain('Comprobantes por resolver (2)');
    expect(element.textContent).toContain('DNI inválido');

    button('Reintentar').click();
    http.expectOne((r) => r.method === 'POST' && r.url.endsWith('/vouchers/1/refresh')).flush({});
    await list([]);
    expect(element.textContent).not.toContain('por resolver');
    expect(resolved).toHaveBeenCalledOnce();
  });

  it('abre la emisión del pago cuyo comprobante fue rechazado', async () => {
    const { http, element, button, list } = setup(true);
    await list([rejected]);
    button('Emitir de nuevo').click();
    http.expectOne((r) => r.url.endsWith('/payments/5')).flush({
      id: 5, amount: 2000, state: 'paid', paymentType: 'CASH', order: { productOrders: [] },
    });
    await vi.waitFor(() =>
      http.expectOne((r) => r.url.endsWith('/vouchers/settings')).flush({ enabled: true, problem: null }),
    );
    expect(element.querySelector('app-create-voucher-modal')?.textContent).toContain('Pago #5');
  });

  it('no consulta nada si el puesto no emite comprobantes', () => {
    const { http, element } = setup(false);
    http.expectNone(() => true);
    expect(element.textContent).not.toContain('por resolver');
  });
});
