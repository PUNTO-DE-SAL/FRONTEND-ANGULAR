import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';

import { ProductService } from '@products/services/product.service';
import { OrderProductsComponent } from './order-products.component';

const product = (id: number, name: string, available: boolean, productTypeId = 1) => ({
  id, name, available, productTypeId, price: 10, description: '', active: true, productTypeName: 'X',
});

describe('OrderProductsComponent', () => {
  const setup = async () => {
    const productService = {
      version: () => 0,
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
      ],
    });
    const fixture = TestBed.createComponent(OrderProductsComponent);
    fixture.componentRef.setInput('selectedTable', { id: 1, number: '1' });
    await fixture.whenStable();
    const element: HTMLElement = fixture.nativeElement;
    const names = () => [...element.querySelectorAll('h3')].map((title) => title.title);
    return { fixture, element, names };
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
});
