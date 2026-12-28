import { provideHttpClient, withXhr } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { OrderCartService, TAKEAWAY_CART } from '../../../services/order-cart.service';
import { OrderSummaryComponent } from './order-summary.component';

describe('OrderSummaryComponent', () => {
  afterEach(() => sessionStorage.clear());

  const setup = async (table: object | null) => {
    TestBed.configureTestingModule({
      providers: [provideZonelessChangeDetection(), provideHttpClient(withXhr()), provideHttpClientTesting()],
    });
    const cart = TestBed.inject(OrderCartService);
    cart.setCurrentTable(table ? 1 : TAKEAWAY_CART);
    cart.addProduct({ id: 6, name: 'Seco', price: 10, productTypeName: 'SEGUNDOS' } as never);
    const fixture = TestBed.createComponent(OrderSummaryComponent);
    fixture.componentRef.setInput('selectedTable', table);
    const save = vi.fn();
    fixture.componentInstance.save.subscribe(save);
    await fixture.whenStable();
    const element: HTMLElement = fixture.nativeElement;
    const button = [...element.querySelectorAll('button')].find((b) => b.textContent?.includes('Guardar'))!;
    return { fixture, element, save, button };
  };

  it('para llevar exige el nombre y no envía mesa', async () => {
    const { fixture, element, save, button } = await setup(null);
    expect(button.disabled).toBe(true);

    const name = element.querySelector<HTMLInputElement>('#order-customer')!;
    name.value = '  Ana ';
    name.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    button.click();
    expect(save).toHaveBeenCalledOnce();
    expect(save.mock.calls[0][0]).toMatchObject({ customerName: 'Ana' });
    expect(save.mock.calls[0][0]).not.toHaveProperty('tableId');
  });

  it('en una mesa no pide nombre', async () => {
    const { element, save, button } = await setup({ id: 1, number: '1', status: 'AVAILABLE' });
    expect(element.querySelector('#order-customer')).toBeNull();
    button.click();
    expect(save.mock.calls[0][0]).toMatchObject({ tableId: 1 });
  });
});
