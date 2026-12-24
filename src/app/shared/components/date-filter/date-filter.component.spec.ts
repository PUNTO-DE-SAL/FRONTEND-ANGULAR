import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { DateFilterComponent } from './date-filter.component';

describe('DateFilterComponent', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    // 8 p. m. del 24 en Lima: en UTC ya es 25
    vi.setSystemTime(new Date('2026-12-25T01:00:00Z'));
  });
  afterEach(() => vi.useRealTimers());

  const setup = async () => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
    const fixture = TestBed.createComponent(DateFilterComponent);
    await fixture.whenStable();
    const element: HTMLElement = fixture.nativeElement;
    const change = async (selector: string, value: string) => {
      const control = element.querySelector<HTMLInputElement | HTMLSelectElement>(selector)!;
      control.value = value;
      control.dispatchEvent(new Event('change'));
      await fixture.whenStable();
    };
    return { range: fixture.componentInstance.range, element, change };
  };

  it('usa el día de Lima y no el de UTC', async () => {
    const { range, change } = await setup();
    await change('select', 'today');
    expect(range()).toEqual({ from: '2026-12-24', to: '2026-12-24' });
    await change('select', 'yesterday');
    expect(range()).toEqual({ from: '2026-12-23', to: '2026-12-23' });
    await change('select', 'week');
    expect(range()).toEqual({ from: '2026-12-18', to: '2026-12-24' });
    await change('select', 'any');
    expect(range()).toEqual({ from: '', to: '' });
  });

  it('no deja un rango cruzado', async () => {
    const { range, element, change } = await setup();
    expect(element.querySelector('input')).toBeNull();
    await change('select', 'custom');
    await change('[aria-label=Hasta]', '2026-12-10');
    expect(range()).toEqual({ from: '', to: '2026-12-10' });
    await change('[aria-label=Desde]', '2026-12-15');
    expect(range()).toEqual({ from: '2026-12-15', to: '2026-12-15' });
  });
});
