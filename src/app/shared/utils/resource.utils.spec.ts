import { provideZonelessChangeDetection, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { rxResource } from '@angular/core/rxjs-interop';
import { Observable, of, throwError } from 'rxjs';

import { lastValue } from './resource.utils';

describe('lastValue', () => {
  it('conserva lo cargado si la recarga falla, pero no al pedir otra página', async () => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
    let answer: () => Observable<string> = () => of('pedidos');
    const page = signal(1);
    const { resource, last } = TestBed.runInInjectionContext(() => {
      const resource = rxResource({ params: () => page(), stream: () => answer() });
      return { resource, last: lastValue(resource, () => page()) };
    });
    const settle = () => TestBed.tick() ?? new Promise((resolve) => setTimeout(resolve));
    expect(last()).toBeUndefined();
    await settle();
    expect(last()).toBe('pedidos');

    answer = () => throwError(() => new Error('sin red'));
    resource.reload();
    expect(last()).toBe('pedidos');
    await settle();
    expect(resource.error()).toBeTruthy();
    expect(last()).toBe('pedidos');

    page.set(2);
    expect(last()).toBeUndefined();
    await settle();
    expect(last()).toBeUndefined();
  });
});
