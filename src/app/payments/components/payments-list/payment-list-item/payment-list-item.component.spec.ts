import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { PaymentListItemComponent } from './payment-list-item.component';

describe('PaymentListItemComponent', () => {
  const render = async (voucher: object | null) => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
    const fixture = TestBed.createComponent(PaymentListItemComponent);
    fixture.componentRef.setInput('payment', { id: 9, amount: 1000, state: 'paid', paymentType: 'CASH', voucher });
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  };
  const voucher = { id: 1, series: 'B001', number: '7', voucherType: 'RECEIPT', pdfUrl: 'http://x/1.pdf' };

  it('muestra el comprobante vigente en vez de ofrecer otro', async () => {
    const element = await render({ ...voucher, status: 'ACCEPTED' });
    expect(element.querySelector('a[href="http://x/1.pdf"]')?.textContent).toContain('B001-000007');
    expect(element.querySelector('button')).toBeNull();
  });

  it('permite emitir si no tiene, si se anuló o si se rechazó', async () => {
    expect((await render(null)).querySelector('button')?.textContent).toContain('Generar');
    for (const [status, label] of [['VOIDED', 'Anulado'], ['REJECTED', 'Rechazado']]) {
      const element = await render({ ...voucher, status });
      expect(element.textContent).toContain(label);
      expect(element.querySelector('button')?.textContent).toContain('Generar');
    }
  });
});
