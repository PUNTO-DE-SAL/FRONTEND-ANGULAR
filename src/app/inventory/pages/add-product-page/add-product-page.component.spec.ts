import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { NEVER } from 'rxjs';

import { WebSocketService } from '@shared/services/websocket.service';
import { RecipeItem } from '../../forms/product.form';
import { UnitOfMeasure } from '../../interfaces/inventory.interface';
import { AddProductPageComponent } from './add-product-page.component';

const PAPA: RecipeItem = { inventoryId: 6, name: 'Papa', quantity: 0.2, unitOfMeasure: UnitOfMeasure.KG };

describe('AddProductPageComponent', () => {
  it('cambiar de categoría no borra la receta y una bebida no la envía', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        provideRouter([{ path: 'inventory', children: [] }]),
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

    const type = async (selector: string, value: string, event = 'input') => {
      const field = element.querySelector<HTMLInputElement>(selector)!;
      field.value = value;
      field.dispatchEvent(new Event(event, { bubbles: true }));
      field.dispatchEvent(new Event('change', { bubbles: true }));
      await fixture.whenStable();
    };
    fixture.componentInstance['setRecipe']([PAPA]);
    await type('select', '4');
    expect(element.textContent).toContain('Papa');

    await type('select', '2');
    expect(element.textContent).not.toContain('Papa');
    await type('input[placeholder="Ej: Lomo Saltado"]', 'Chicha');
    await type('input[placeholder="0.00"]', '4');
    await type('app-stock-section input', '10');
    element.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    await new Promise((resolve) => setTimeout(resolve));

    const { body } = http.expectOne(({ method }) => method === 'POST').request;
    expect(body).toMatchObject({ name: 'Chicha', productTypeId: 2, initialQuantity: 10 });
    expect(body).not.toHaveProperty('recipe');
  });
});
