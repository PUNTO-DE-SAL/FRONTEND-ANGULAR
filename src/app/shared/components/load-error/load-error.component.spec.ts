import { provideZonelessChangeDetection, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { LoadErrorComponent } from './load-error.component';

describe('LoadErrorComponent', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  const setup = (stale: boolean) => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
    const fixture = TestBed.createComponent(LoadErrorComponent);
    const error = signal<Error | undefined>(new Error('Sin red'));
    const reload = vi.fn();
    fixture.componentRef.setInput('resource', { error, reload });
    fixture.componentRef.setInput('stale', stale);
    fixture.detectChanges();
    return { fixture, error, reload, element: fixture.nativeElement as HTMLElement };
  };

  it('con datos anteriores a la vista lo dice y reintenta hasta que cargue', () => {
    const { fixture, error, reload, element } = setup(true);
    expect(element.textContent).toContain('Se muestra lo último que se cargó.');
    vi.advanceTimersByTime(10_000);
    expect(reload).toHaveBeenCalledOnce();

    error.set(undefined); // Recargando
    fixture.detectChanges();
    vi.advanceTimersByTime(60_000);
    expect(reload).toHaveBeenCalledOnce();

    error.set(new Error('Sin red'));
    fixture.detectChanges();
    vi.advanceTimersByTime(10_000);
    expect(reload).toHaveBeenCalledTimes(2);
  });

  it('sin datos que mostrar solo reintenta quien lo pide', () => {
    const { reload, element } = setup(false);
    vi.advanceTimersByTime(60_000);
    expect(reload).not.toHaveBeenCalled();
    element.querySelector('button')!.click();
    expect(reload).toHaveBeenCalledOnce();
  });
});
