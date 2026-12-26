import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Subject } from 'rxjs';

import { WebSocketService } from '@shared/services/websocket.service';
import { injectProductCatalog } from './product-catalog';

const product = (id: number, name: string, productTypeId: number, available = true) => ({
  id, name, productTypeId, available, price: 10, productTypeName: 'X',
});

describe('injectProductCatalog', () => {
  const productEvents$ = new Subject<unknown>();

  const setup = () => {
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: WebSocketService, useValue: { productEvents$, reconnected$: new Subject() } },
      ],
    });
    const catalog = TestBed.runInInjectionContext(() => injectProductCatalog());
    const http = TestBed.inject(HttpTestingController);
    const products = () => http.expectOne((r) => r.url.endsWith('/products'));
    const settle = async () => {
      await new Promise((resolve) => setTimeout(resolve));
      TestBed.tick();
    };
    return { catalog, http, products, settle, names: () => catalog.products().map((p) => p.name) };
  };

  const load = async () => {
    const context = setup();
    TestBed.tick();
    context.http
      .expectOne((r) => r.url.endsWith('/products-types'))
      .flush({ content: [{ id: 1, name: 'ENTRADAS' }, { id: 4, name: 'SEGUNDOS' }] });
    context.products().flush({
      content: [product(1, 'CEVICHE', 1), product(2, 'AJÍ DE GALLINA', 4)],
    });
    await context.settle();
    return context;
  };

  it('cambiar de categoría y buscar no hace más peticiones', async () => {
    const { catalog, http, names, settle } = await load();
    expect(names()).toEqual(['CEVICHE']);

    catalog.category.set(catalog.categories()[1]);
    expect(names()).toEqual(['AJÍ DE GALLINA']);

    // La búsqueda mira todas las categorías y no distingue tildes
    catalog.category.set(catalog.categories()[0]);
    catalog.searchText.set('aji');
    expect(names()).toEqual(['AJÍ DE GALLINA']);
    await settle();
    http.verify();
  });

  it('si un producto cambia, conserva la lista hasta tener la nueva', async () => {
    const { catalog, products, names, settle } = await load();
    expect(names()).toEqual(['CEVICHE']); // La pantalla ya la mostraba

    productEvents$.next({});
    await settle();
    expect(catalog.isLoading()).toBe(false);
    expect(names()).toEqual(['CEVICHE']);

    products().flush({ content: [product(1, 'CEVICHE', 1, false)] });
    await settle();
    expect(catalog.products()[0].available).toBe(false);
  });

  it('un fallo al recargar no deja una lista vieja como si estuviera al día', async () => {
    const { catalog, products, settle } = await load();
    expect(catalog.isReady()).toBe(true);

    productEvents$.next({});
    await settle();
    products().flush('error', { status: 500, statusText: 'Error' });
    await settle();
    expect(catalog.isReady()).toBe(false);
    expect(catalog.productsResource.error()).toBeTruthy();
  });
});
