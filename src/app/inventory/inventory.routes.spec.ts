import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { NEVER } from 'rxjs';

import { WebSocketService } from '@shared/services/websocket.service';
import inventoryRoutes from './inventory.routes';

const product = (id: number, type: number, name = `Plato ${id}`) => ({
  id, name, price: 10, description: '', active: true, available: true,
  productTypeId: type, productTypeName: type === 4 ? 'SEGUNDOS' : 'ENTRADAS',
});

describe('rutas de inventario', () => {
  const setup = async () => {
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        provideRouter([{ path: 'inventory', children: inventoryRoutes }], withComponentInputBinding()),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: WebSocketService, useValue: { productEvents$: NEVER, reconnected$: NEVER } },
      ],
    });
    const http = TestBed.inject(HttpTestingController);
    const router = TestBed.inject(Router);
    const harness = await RouterTestingHarness.create();
    let products = [product(1, 1), ...Array.from({ length: 12 }, (_, i) => product(i + 2, 4))];

    const settle = async () => {
      // Cada página se descarga aparte: se espera a que termine de abrir
      do await new Promise((resolve) => setTimeout(resolve));
      while (router.currentNavigation());
      harness.detectChanges();
    };
    const answer = async () => {
      await settle();
      for (const call of http.match(() => true)) {
        const { url } = call.request;
        if (url.endsWith('/products-types')) call.flush({ content: [{ id: 1, name: 'ENTRADAS' }, { id: 4, name: 'SEGUNDOS' }] });
        else call.flush({ content: url.endsWith('/products') ? products : [] });
      }
      await settle();
    };
    const root = harness.fixture.nativeElement as HTMLElement;
    const click = async (text: string) => {
      const target = [...root.querySelectorAll<HTMLElement>('main button, main a')].find((el) => el.textContent?.trim() === text)!;
      target.click();
      await settle();
    };
    const names = () => [...root.querySelectorAll('main .pds-card p.truncate')].map((el) => el.textContent!.trim());

    await harness.navigateByUrl('/inventory');
    await answer();
    return { router, root, click, names, answer, settle, setProducts: (next: typeof products) => (products = next) };
  };

  it('abrir y cerrar un formulario conserva categoría, búsqueda y página, y refresca la lista', async () => {
    const { router, root, click, names, answer, settle, setProducts } = await setup();
    await click('Productos');
    await click('SEGUNDOS');
    const search = root.querySelector<HTMLInputElement>('.pds-search-input')!;
    search.value = 'plato';
    search.dispatchEvent(new Event('input'));
    await router.navigate([], { queryParams: { page: 2 } });
    await settle();
    expect(names()).toEqual(['Plato 12', 'Plato 13']);

    await click('Producto');
    expect(router.url).toBe('/inventory/add-product?page=2');
    await answer();
    expect(names()).toEqual(['Plato 12', 'Plato 13']);

    setProducts([...Array.from({ length: 12 }, (_, i) => product(i + 2, 4)), product(20, 4, 'Plato nuevo')]);
    root.querySelector<HTMLElement>('[aria-label="Cerrar"]')!.click();
    await settle();
    expect(router.url).toBe('/inventory/list?page=2');
    // Mientras recarga sigue la lista anterior, sin esqueleto
    expect(names()).toEqual(['Plato 12', 'Plato 13']);
    await answer();
    expect(names()).toEqual(['Plato 12', 'Plato 13', 'Plato nuevo']);
    expect(search.isConnected).toBe(true);
    expect(search.value).toBe('plato');
  });

  it('si la página actual queda vacía muestra la última que tiene ítems', async () => {
    const { router, click, names, answer, settle, setProducts } = await setup();
    await router.navigate([], { queryParams: { page: 2 } });
    await click('Producto');
    await answer();
    setProducts([product(1, 1), product(2, 4)]);
    await router.navigate(['/inventory/list'], { queryParamsHandling: 'preserve' });
    await answer();
    await settle();
    expect(names()).toEqual(['Plato 1', 'Plato 2']);
  });
});
