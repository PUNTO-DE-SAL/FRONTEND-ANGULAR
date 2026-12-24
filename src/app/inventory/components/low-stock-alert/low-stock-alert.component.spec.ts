import { provideHttpClient, withXhr } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Subject } from 'rxjs';

import { AuthService } from '@auth/services/auth.service';
import { WebSocketService } from '@shared/services/websocket.service';
import { LowStockAlertComponent } from './low-stock-alert.component';

const item = (id: number, quantity: number) => ({
  id, name: `Bebida ${id}`, quantity, minStock: 5, type: 'BEVERAGE', unitOfMeasure: 'UNIDAD',
});

describe('LowStockAlertComponent', () => {
  const setup = async (allowed: boolean) => {
    const stockEvents$ = new Subject();
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        provideRouter([]),
        provideHttpClient(withXhr()),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: { hasRole: () => allowed } },
        { provide: WebSocketService, useValue: { stockEvents$ } },
      ],
    });
    const fixture = TestBed.createComponent(LowStockAlertComponent);
    fixture.detectChanges();
    const http = TestBed.inject(HttpTestingController);
    const respond = async (body: unknown) => {
      TestBed.tick();
      http.expectOne(({ url }) => url.endsWith('/inventory/low-stock')).flush(body as object);
      await fixture.whenStable();
      return (fixture.nativeElement as HTMLElement).textContent!.replace(/\s+/g, ' ');
    };
    return { http, respond, stockEvents$, element: fixture.nativeElement as HTMLElement };
  };

  it('lista lo que falta y resume el resto', async () => {
    const { respond } = await setup(true);
    const text = await respond([item(1, 0), ...[2, 3, 4, 5, 6, 7].map((id) => item(id, 3))]);
    expect(text).toContain('Por reponer (7)');
    expect(text).toContain('Bebida 1 Agotado');
    expect(text).toContain('Bebida 2 Quedan 3 und');
    expect(text).toContain('y 2 más');
  });

  it('se actualiza cuando el servidor avisa', async () => {
    const { respond, stockEvents$ } = await setup(true);
    expect(await respond([])).not.toContain('Por reponer');
    stockEvents$.next({});
    expect(await respond([item(1, 4)])).toContain('Por reponer (1)');
  });

  it('no consulta ni muestra nada a quien no maneja el inventario', async () => {
    const { http, element } = await setup(false);
    http.verify();
    expect(element.textContent!.trim()).toBe('');
  });
});
