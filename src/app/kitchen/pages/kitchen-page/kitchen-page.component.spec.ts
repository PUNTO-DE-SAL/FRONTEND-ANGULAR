import { provideHttpClient, withXhr } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import KitchenPageComponent from './kitchen-page.component';

const order = (tableNumber: string, orderStatus: string, time: string, returned: string | null = null) => ({
  id: tableNumber, tableId: 1, tableNumber, orderStatus, comment: '', totalItems: 0, totalPrice: 0,
  createdAt: `2026-12-28T${time}:00Z`,
  returnedToKitchenAt: returned && `2026-12-28T${returned}:00Z`,
  productOrders: [], orderEmployees: [],
});

const separacion = (id: number, clientName: string, status: string) => ({
  id, clientName, status, date: '2026-12-28', createdAt: '2026-12-28T17:00:00Z', notes: null,
  items: [{ id, productName: 'LOMITO', quantity: 2 }],
});

describe('KitchenPageComponent', () => {
  const setup = async () => {
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(), provideRouter([]),
        provideHttpClient(withXhr()), provideHttpClientTesting(),
      ],
    });
    const fixture = TestBed.createComponent(KitchenPageComponent);
    const http = TestBed.inject(HttpTestingController);
    const element: HTMLElement = fixture.nativeElement;
    fixture.detectChanges();
    const orders = http.expectOne((r) => r.url.endsWith('/orders/filter-array-status'));
    expect(orders.request.params.get('limit')).toBe('500');
    orders.flush({
      content: [
        order('1', 'PENDING', '17:00', '17:40'),
        order('2', 'READY', '17:05'),
        order('3', 'PREPARING', '17:10'),
        order('4', 'PENDING', '17:20'),
      ],
    });
    http.expectOne((r) => r.url.endsWith('/separaciones/hoy')).flush([
      separacion(1, 'Ana', 'LISTA'), separacion(2, 'Luis', 'PENDIENTE'), separacion(3, 'Eva', 'ENTREGADA'),
    ]);
    await fixture.whenStable();
    const click = async (text: string) => {
      [...element.querySelectorAll('button')].filter((b) => b.textContent?.includes(text)).at(-1)!.click();
      await fixture.whenStable();
    };
    return { fixture, http, element, click };
  };

  it('el pedido que volvió por un agregado espera desde entonces, y lo listo va al final', async () => {
    const { fixture, element } = await setup();
    const tables = () =>
      [...element.querySelectorAll('app-order-card')].map((c) => c.textContent?.match(/Mesa (\d+)/)?.[1]);
    expect(tables()).toEqual(['3', '4', '1', '2']);
    expect(element.textContent).toContain('Agregado');

    const search = element.querySelector<HTMLInputElement>('input[type=number]')!;
    search.value = '4';
    search.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    expect(tables()).toEqual(['4']);
  });

  it('muestra las separaciones abiertas y marca lista la elegida', async () => {
    const { http, element, click } = await setup();
    await click('Separaciones');
    const names = [...element.querySelectorAll('article h2')].map((h) => h.textContent);
    expect(names).toEqual(['Luis', 'Ana']);

    await click('Marcar lista');
    await click('Confirmar');
    const request = http.expectOne((r) => r.url.endsWith('/separaciones/2/estado'));
    expect(request.request.body).toEqual({ status: 'LISTA' });
  });
});
