import { provideHttpClient, withXhr } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { CreateVoucherModalComponent } from './create-voucher-modal.component';

describe('CreateVoucherModalComponent', () => {
  const setup = async (settings: object = { enabled: true, problem: null }, customer?: object) => {
    TestBed.configureTestingModule({
      providers: [provideZonelessChangeDetection(), provideHttpClient(withXhr()), provideHttpClientTesting()],
    });
    const fixture = TestBed.createComponent(CreateVoucherModalComponent);
    fixture.componentRef.setInput('payment', {
      id: 9, amount: 1000, state: 'paid', paymentType: 'CASH', order: { productOrders: [] }, customer,
    });
    fixture.detectChanges();
    const http = TestBed.inject(HttpTestingController);
    const settle = async () => {
      await new Promise((resolve) => setTimeout(resolve));
      await fixture.whenStable();
    };
    http.expectOne((r) => r.url.endsWith('/vouchers/settings')).flush(settings);
    await settle();
    const element: HTMLElement = fixture.nativeElement;
    const submit = element.querySelector<HTMLButtonElement>('.pds-modal-footer .pds-btn-primary')!;
    const issue = () => http.expectOne((r) => r.method === 'POST' && r.url.endsWith('/vouchers'));
    return { http, element, submit, issue, settle };
  };

  const voucher = { id: 1, series: 'BBB1', number: '7', voucherType: 'RECEIPT', pdfUrl: '' };

  it('emite una boleta sin cliente y no deja emitirla dos veces', async () => {
    const { element, submit, issue, settle } = await setup();
    submit.click();
    const request = issue();
    expect(request.request.body).toEqual({ paymentId: 9, type: 'RECEIPT', customerId: null });
    request.flush({ ...voucher, status: 'ACCEPTED', pdfUrl: 'http://x/1.pdf' });
    await settle();
    expect(element.textContent).toContain('Boleta BBB1-000007 emitida');
    expect(submit.disabled).toBe(true);
  });

  it('avisa que no se emita otra si Nubefact no respondió', async () => {
    const { element, submit, issue, settle } = await setup();
    submit.click();
    issue().flush({ ...voucher, status: 'PENDING' });
    await settle();
    expect(element.textContent).toContain('No emitas otra');
    expect(submit.disabled).toBe(true);
  });

  it('muestra el motivo del rechazo y permite corregir', async () => {
    const { element, submit, issue, settle } = await setup();
    submit.click();
    issue().flush({ message: 'Nubefact rechazó la operación: RUC' }, { status: 400, statusText: 'Bad Request' });
    await settle();
    expect(element.textContent).toContain('RUC');
    expect(submit.disabled).toBe(false);
  });

  it('ofrece factura solo si el negocio tiene serie de facturas', async () => {
    const { element } = await setup({ enabled: true, problem: null, invoiceSeries: '', igvRate: 0 });
    expect(element.textContent).not.toContain('Requiere RUC');
    TestBed.resetTestingModule();
    const other = await setup({ enabled: true, problem: null, invoiceSeries: 'FFF1', igvRate: 18 });
    expect(other.element.textContent).toContain('Requiere RUC');
  });

  it('no permite emitir con la facturación apagada', async () => {
    const { element, submit } = await setup({ enabled: false, problem: 'No está activada' });
    expect(submit.disabled).toBe(true);
    expect(element.textContent).toContain('No está activada');
  });

  it('pide consultar el DNI del cliente antes de emitir', async () => {
    const customer = { id: 7, name: 'Rosa', documentNumber: '70000001', documentVerified: false };
    const { element, submit } = await setup(undefined, customer);
    expect(submit.disabled).toBe(true);
    expect(element.textContent).toContain('Falta consultar el documento 70000001');
    TestBed.resetTestingModule();
    const other = await setup(undefined, { ...customer, documentVerified: true });
    expect(other.submit.disabled).toBe(false);
  });
});
