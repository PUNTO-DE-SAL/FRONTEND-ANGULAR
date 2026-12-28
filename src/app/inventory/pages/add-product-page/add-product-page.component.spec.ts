import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { NEVER } from 'rxjs';

import { WebSocketService } from '@shared/services/websocket.service';
import { RecipeItem } from '../../forms/product.form';
import { UnitOfMeasure } from '../../interfaces/inventory.interface';
import { AddProductPageComponent } from './add-product-page.component';

const PAPA: RecipeItem = { inventoryId: 6, name: 'Papa', quantity: 0.2, unitOfMeasure: UnitOfMeasure.KG };

describe('AddProductPageComponent', () => {
  const setup = async () => {
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        provideRouter([{ path: 'inventory', children: [{ path: '**', children: [] }] }]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: WebSocketService, useValue: { productEvents$: NEVER, reconnected$: NEVER } },
      ],
    });
    const fixture = TestBed.createComponent(AddProductPageComponent);
    const http = TestBed.inject(HttpTestingController);
    const element = fixture.nativeElement as HTMLElement;
    TestBed.tick();
    http.expectOne(({ url }) => url.endsWith('/products-types')).flush({
      content: [{ id: 1, name: 'ENTRADAS' }, { id: 2, name: 'BEBIDAS' }, { id: 4, name: 'SEGUNDOS' }],
    });
    await fixture.whenStable();

    const type = async (selector: string, value: string) => {
      const field = element.querySelector<HTMLInputElement>(selector)!;
      field.value = value;
      field.dispatchEvent(new Event('input', { bubbles: true }));
      field.dispatchEvent(new Event('change', { bubbles: true }));
      await fixture.whenStable();
    };
    const settle = () => new Promise((resolve) => setTimeout(resolve));
    const submit = async () => {
      element.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
      await settle();
    };
    return { fixture, http, element, type, submit, settle };
  };

  it('cambiar de categoría no borra la receta y una bebida no la envía', async () => {
    const { fixture, http, element, type, submit } = await setup();
    fixture.componentInstance['setRecipe']([PAPA]);
    await type('select', '4');
    expect(element.textContent).toContain('Papa');

    await type('select', '2');
    expect(element.textContent).not.toContain('Papa');
    await type('input[placeholder="Ej: Lomo Saltado"]', 'Chicha');
    await type('input[placeholder="0.00"]', '4');
    await type('app-stock-section input', '10');
    await submit();

    const { body } = http.expectOne(({ method }) => method === 'POST').request;
    expect(body).toMatchObject({ name: 'Chicha', productTypeId: 2, initialQuantity: 10 });
    expect(body).not.toHaveProperty('recipe');
  });

  it('un plato sin receta se puede guardar solo si se marca', async () => {
    const { fixture, http, element, type, submit } = await setup();
    await type('input[placeholder="Ej: Lomo Saltado"]', 'Ceviche');
    await type('input[placeholder="0.00"]', '20');
    await submit();
    http.expectNone(({ method }) => method === 'POST');
    await fixture.whenStable();
    expect(element.textContent).toContain('marca que se vende sin receta');

    element.querySelector<HTMLInputElement>('app-recipe-section input[type=checkbox]')!.click();
    await submit();
    const { body } = http.expectOne(({ method }) => method === 'POST').request;
    expect(body).toMatchObject({ withoutRecipe: true, recipe: [] });
  });

  it('si la foto falla, lleva a editar el producto ya creado en vez de repetir el alta', async () => {
    const { fixture, http, type, submit, settle } = await setup();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate');
    URL.createObjectURL = () => 'blob:foto';
    URL.revokeObjectURL = () => undefined;
    fixture.componentInstance['setRecipe']([PAPA]);
    fixture.componentInstance['photo'].set(new Blob(['x']));
    await type('input[placeholder="Ej: Lomo Saltado"]', 'Ceviche');
    await type('input[placeholder="0.00"]', '20');
    await submit();
    http.expectOne(({ url, method }) => method === 'POST' && url.endsWith('/products')).flush({ id: 9 });
    await settle();
    const upload = http.expectOne(({ url }) => url.endsWith('/products/9/image'));
    expect((upload.request.body as FormData).get('file')).toBeInstanceOf(Blob);
    upload.flush('error', { status: 500, statusText: 'Error' });
    await settle();
    expect(navigate).toHaveBeenCalledWith(['/inventory/edit-product', 9], {
      queryParams: { photoFailed: true },
      queryParamsHandling: 'merge',
    });
  });

  it('se puede reintentar sin cambiar nada cuando el servidor falla', async () => {
    const { fixture, http, element, type, submit, settle } = await setup();
    fixture.componentInstance['setRecipe']([PAPA]);
    await type('input[placeholder="Ej: Lomo Saltado"]', 'Ceviche');
    await type('input[placeholder="0.00"]', '20');
    await submit();
    http.expectOne(({ method }) => method === 'POST').flush({ message: 'Ya existe' }, { status: 409, statusText: 'Conflict' });
    await settle();
    await fixture.whenStable();
    expect(element.textContent).toContain('Ya existe');

    await submit();
    http.expectOne(({ method }) => method === 'POST');
  });
});
