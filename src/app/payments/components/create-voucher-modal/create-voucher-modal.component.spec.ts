import { provideHttpClient, withXhr } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { CreateVoucherModalComponent } from './create-voucher-modal.component';

const product = (id: number, productTypeName: string, quantity: number, unitPrice: number) => ({
  id,
  productId: id,
  productName: `Producto ${id}`,
  productTypeName,
  quantity,
  unitPrice,
  subtotal: quantity * unitPrice,
});

describe('CreateVoucherModalComponent', () => {
  const generate = (amount: number) => {
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        provideHttpClient(withXhr()),
        provideHttpClientTesting(),
      ],
    });
    const fixture = TestBed.createComponent(CreateVoucherModalComponent);
    fixture.componentRef.setInput('isOpen', false);
    fixture.componentRef.setInput('payment', {
      id: 1,
      amount,
      state: 'paid',
      customer: { id: 1, name: 'Ana', lastname: 'Prueba', documentNumber: '00000000', documentType: 'DNI' },
      order: { productOrders: [product(14, 'SEGUNDOS', 2, 10), product(1, 'ENTRADAS', 3, 5)] },
    });
    fixture.componentInstance.generateVoucher();
    return fixture.componentInstance;
  };

  it('factura solo lo cobrado: la entrada excedente y los segundos', () => {
    generate(2500);
    const { body } = TestBed.inject(HttpTestingController).expectOne((r) =>
      r.url.endsWith('/nubefact/receipt'),
    ).request;

    expect(body.total).toBe(25);
    expect(body.total_gravada + body.total_igv).toBeCloseTo(25, 2);
    expect(body.items.map((i: { cantidad: number }) => i.cantidad)).toEqual([2, 1]);
  });

  it('no emite si el detalle no coincide con el monto cobrado', () => {
    const component = generate(3500);
    TestBed.inject(HttpTestingController).expectNone((r) => r.url.includes('/nubefact/'));
    expect(component.errorMessage()).toContain('se cobró S/ 35.00');
  });
});
