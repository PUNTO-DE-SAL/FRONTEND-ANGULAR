import { provideHttpClient, withXhr } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { CustomerSearchComponent } from './customer-search.component';

describe('CustomerSearchComponent', () => {
  it('crea al cliente que no existe solo con su nombre y lo deja elegido', async () => {
    TestBed.configureTestingModule({
      providers: [provideZonelessChangeDetection(), provideHttpClient(withXhr()), provideHttpClientTesting()],
    });
    const fixture = TestBed.createComponent(CustomerSearchComponent);
    const http = TestBed.inject(HttpTestingController);
    const element: HTMLElement = fixture.nativeElement;
    const button = (text: string) =>
      [...element.querySelectorAll('button')].find((b) => b.textContent?.includes(text))!;
    const type = async (value: string) => {
      const input = element.querySelector('input')!;
      input.value = value;
      input.dispatchEvent(new Event('input'));
      await fixture.whenStable();
    };
    await fixture.whenStable();

    await type('Rosa');
    await vi.waitFor(() => http.expectOne((r) => r.url.endsWith('/customers/search')).flush([]));
    await fixture.whenStable();
    button('Crear cliente "Rosa"').click();
    await fixture.whenStable();
    expect(element.querySelector('input')!.value).toBe('Rosa');

    // Sin nombre no se guarda
    await type(' ');
    button('Crear cliente').click();
    await fixture.whenStable();
    expect(element.textContent).toContain('El nombre es requerido');
    http.expectNone((r) => r.method === 'POST');

    await type('Rosa');
    button('Crear cliente').click();
    const request = await vi.waitFor(() => http.expectOne((r) => r.method === 'POST'));
    expect(request.request.body).toEqual({ name: 'Rosa', lastname: '', phone: '', documentNumber: '' });
    request.flush({ id: 9, name: 'Rosa', lastname: '' });
    await fixture.whenStable();

    expect(fixture.componentInstance.value()?.id).toBe(9);
    expect(element.textContent).toContain('Rosa');
  });
});
