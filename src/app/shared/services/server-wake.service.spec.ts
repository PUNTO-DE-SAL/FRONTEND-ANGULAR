import { provideHttpClient, withXhr } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { ServerWakeService } from './server-wake.service';

describe('ServerWakeService', () => {
  const isHealth = ({ url }: { url: string }) => url.endsWith('/actuator/health');

  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  const setup = () => {
    TestBed.configureTestingModule({
      providers: [provideZonelessChangeDetection(), provideHttpClient(withXhr()), provideHttpClientTesting()],
    });
    const wake = TestBed.inject(ServerWakeService);
    const ready = vi.fn();
    wake.whenReady().subscribe(ready);
    return { wake, ready, backend: TestBed.inject(HttpTestingController) };
  };

  it('con el servidor despierto no muestra el aviso y pregunta una sola vez', () => {
    const { wake, ready, backend } = setup();
    wake.whenReady().subscribe(ready);
    backend.expectOne(isHealth).flush('{}');
    vi.advanceTimersByTime(5_000);
    expect(ready).toHaveBeenCalledTimes(2);
    expect(wake.ready()).toBe(true);
    expect(wake.waking()).toBe(false);
  });

  it('dormido, avisa e insiste hasta que responde', () => {
    const { wake, ready, backend } = setup();
    backend.expectOne(isHealth).error(new ProgressEvent('error'));
    vi.advanceTimersByTime(2_000);
    expect(wake.waking()).toBe(true);
    backend.expectOne(isHealth).flush('', { status: 502, statusText: 'x' });
    vi.advanceTimersByTime(2_000);
    expect(ready).not.toHaveBeenCalled();

    backend.expectOne(isHealth).flush('{}');
    expect(ready).toHaveBeenCalledOnce();
    expect(wake.waking()).toBe(false);
  });

  it('si no despierta en tres minutos deja pasar las peticiones para que muestren su error', () => {
    const { ready, backend } = setup();
    for (let i = 0; i < 90; i++) {
      backend.expectOne(isHealth).error(new ProgressEvent('error'));
      vi.advanceTimersByTime(2_000);
    }
    expect(ready).not.toHaveBeenCalled();
    backend.expectOne(isHealth).error(new ProgressEvent('error'));
    expect(ready).toHaveBeenCalledOnce();
  });
});
