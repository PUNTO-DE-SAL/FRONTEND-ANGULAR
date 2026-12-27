import { HttpClient, HttpErrorResponse, provideHttpClient, withInterceptors, withXhr } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideZonelessChangeDetection, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Subject } from 'rxjs';

import { ServerWakeService } from '@shared/services/server-wake.service';
import { UnconfirmedWriteError } from '@shared/utils/http-error.utils';
import { connectionInterceptor } from './connection.interceptor';

describe('connectionInterceptor', () => {
  const setup = (wake: object = { ready: signal(true) }) => {
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        provideHttpClient(withXhr(), withInterceptors([connectionInterceptor])),
        provideHttpClientTesting(),
        { provide: ServerWakeService, useValue: wake },
      ],
    });
    return { http: TestBed.inject(HttpClient), backend: TestBed.inject(HttpTestingController) };
  };

  it('limita la espera y da más tiempo a lo que depende de otro servicio', () => {
    const { http, backend } = setup();
    http.get('/api/orders').subscribe();
    http.post('/api/vouchers', {}).subscribe();
    expect(backend.expectOne('/api/orders').request.timeout).toBe(15_000);
    expect(backend.expectOne('/api/vouchers').request.timeout).toBe(60_000);
  });

  it('no envía nada hasta que el servidor despierta', () => {
    const awake = new Subject<void>();
    const { http, backend } = setup({ ready: signal(false), whenReady: () => awake });
    http.post('/api/orders/create', {}).subscribe();
    backend.expectNone('/api/orders/create');
    awake.next();
    backend.expectOne('/api/orders/create');
  });

  const failWith = (method: string, url: string, status: number) => {
    const { http, backend } = setup();
    let error: unknown;
    http.request(method, url).subscribe({ error: (e) => (error = e) });
    const call = backend.expectOne(url);
    if (status === 0) call.error(new ProgressEvent('error'));
    else call.flush(null, { status, statusText: 'x' });
    return error;
  };

  it.each([0, 502, 504])('un cambio sin respuesta (%i) avisa que pudo guardarse', (status) => {
    expect(failWith('POST', '/api/orders/create', status)).toBeInstanceOf(UnconfirmedWriteError);
  });

  it.each([
    ['GET', '/api/orders', 0],
    ['POST', '/api/orders/filter-array-status', 0],
    ['POST', '/api/auth/refresh-token', 0],
    ['POST', '/api/orders/create', 409],
  ])('%s %s con %i conserva el error original', (method, url, status) => {
    expect(failWith(method, url, status)).toBeInstanceOf(HttpErrorResponse);
  });
});
