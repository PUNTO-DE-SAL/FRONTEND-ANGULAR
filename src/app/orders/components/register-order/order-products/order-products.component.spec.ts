import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { NEVER, Observable, of, Subject, throwError } from 'rxjs';

import { ProductService } from '@products/services/product.service';
import { WebSocketService } from '@shared/services/websocket.service';
import { OrderCartService } from '../../../services/order-cart.service';
import { OrderProductsComponent } from './order-products.component';

const product = (id: number, name: string, available: boolean, productTypeId = 1) => ({
  id, name, available, productTypeId, price: 10, description: '', active: true, productTypeName: 'X',
});

describe('OrderProductsComponent', () => {
  const setup = async (fetchSoldOut: () => Observable<number[]> = () => of([])) => {
    const orderEvents$ = new Subject<unknown>();
    const ws = { orderEvents$, separacionEvents$: NEVER, productEvents$: NEVER, reconnected$: NEVER };
    const productService = {
      version: () => 0,
      fetchSoldOut,
      fetchProductsType: () => of([{ id: 1, name: 'ENTRADAS' }]),
      fetchCatalog: () =>
        of([
          product(1, 'CAUSA', false),
          product(2, 'TEQUEÑOS', true),
          product(3, 'OCOPA', false),
          product(4, 'CEVICHE', true),
          product(5, 'CEVICHE MIXTO', false, 2),
          product(6, 'CEVICHE DE CONCHAS', true, 2),
        ]),
    };
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        { provide: ProductService, useValue: productService },
        { provide: WebSocketService, useValue: ws },
      ],
    });
    const fixture = TestBed.createComponent(OrderProductsComponent);
    fixture.componentRef.setInput('selectedTable', { id: 1, number: '1' });
    await fixture.whenStable();
    const element: HTMLElement = fixture.nativeElement;
    const names = () => [...element.querySelectorAll('h3')].map((title) => title.title);
    return { fixture, element, names, orderEvents$ };
  };

  it('muestra primero los disponibles y conserva el orden dentro de cada grupo', async () => {
    const { names } = await setup();
    expect(names()).toEqual(['TEQUEÑOS', 'CEVICHE', 'CAUSA', 'OCOPA']);
  });

  it('al buscar también van primero los disponibles', async () => {
    const { fixture, element, names } = await setup();
    const search = element.querySelector('input')!;
    search.value = 'ceviche';
    search.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    expect(names()).toEqual(['CEVICHE', 'CEVICHE DE CONCHAS', 'CEVICHE MIXTO']);
  });

  it('los agotados bajan marcados y no se agregan; al reponer vuelven', async () => {
    let soldOut = [2];
    const { fixture, element, names, orderEvents$ } = await setup(() => of(soldOut));
    const cart = TestBed.inject(OrderCartService);
    cart.setCurrentTable(1);
    const card = () =>
      [...element.querySelectorAll<HTMLElement>('app-order-product-item')].find((item) =>
        item.textContent?.toUpperCase().includes('TEQUEÑOS'),
      )!;
    expect(names()).toEqual(['CEVICHE', 'CAUSA', 'TEQUEÑOS', 'OCOPA']);
    expect(card().textContent).toContain('Agotado');
    card().click();
    expect(cart.totalItems()).toBe(0);

    soldOut = [];
    orderEvents$.next({});
    await fixture.whenStable();
    expect(names()[0]).toBe('TEQUEÑOS');
    expect(card().textContent).not.toContain('Agotado');
    card().click();
    expect(cart.totalItems()).toBe(1);
  });

  it('si no se puede saber qué está agotado, se puede vender igual', async () => {
    const { names } = await setup(() => throwError(() => new Error('sin red')));
    expect(names()).toEqual(['TEQUEÑOS', 'CEVICHE', 'CAUSA', 'OCOPA']);
  });

  it('si falla una consulta posterior, conserva lo último que se supo', async () => {
    let result: Observable<number[]> = of([2]);
    const { fixture, names, orderEvents$ } = await setup(() => result);
    result = throwError(() => new Error('sin red'));
    orderEvents$.next({});
    await fixture.whenStable();
    expect(names()[0]).toBe('CEVICHE');
  });
});
