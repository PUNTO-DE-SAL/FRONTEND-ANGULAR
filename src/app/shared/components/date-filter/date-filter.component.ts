import { Component, model, signal } from '@angular/core';

import { ANY_DATE, DateRange, daysAgo } from '@shared/utils/date-range.utils';

type Preset = 'any' | 'today' | 'yesterday' | 'week' | 'custom';

/** Filtro por fecha: hoy, ayer, los últimos 7 días o un rango. */
@Component({
  selector: 'app-date-filter',
  host: { class: 'flex flex-wrap items-center gap-2' },
  template: `
    <div class="relative w-full sm:w-auto">
      <select
        #presetSelect
        aria-label="Filtrar por fecha"
        class="pds-filter-select w-full"
        (change)="choose(presetSelect.value)"
      >
        @for (option of options; track option.value) {
          <option [value]="option.value" [selected]="option.value === preset()">{{ option.label }}</option>
        }
      </select>
      <span class="fa-solid fa-chevron-down absolute right-3.5 top-1/2 -translate-y-1/2 text-text-muted text-xs pointer-events-none"></span>
    </div>
    @if (preset() === 'custom') {
      <div class="flex items-center gap-2 w-full sm:w-auto">
        <input
          #fromInput
          type="date"
          aria-label="Desde"
          class="pds-input-sm px-2! min-w-0 sm:w-36"
          [value]="range().from"
          [max]="today()"
          (change)="setRange({ from: fromInput.value, to: range().to }, 'from')"
        />
        <span class="text-text-muted text-sm">a</span>
        <input
          #toInput
          type="date"
          aria-label="Hasta"
          class="pds-input-sm px-2! min-w-0 sm:w-36"
          [value]="range().to"
          [max]="today()"
          (change)="setRange({ from: range().from, to: toInput.value }, 'to')"
        />
      </div>
    }
  `,
})
export class DateFilterComponent {
  readonly range = model<DateRange>(ANY_DATE);

  protected readonly preset = signal<Preset>('any');
  protected readonly today = signal(daysAgo(0));
  protected readonly options: { value: Preset; label: string }[] = [
    { value: 'any', label: 'Cualquier fecha' },
    { value: 'today', label: 'Hoy' },
    { value: 'yesterday', label: 'Ayer' },
    { value: 'week', label: 'Últimos 7 días' },
    { value: 'custom', label: 'Elegir fechas' },
  ];

  protected choose(value: string) {
    const preset = value as Preset;
    this.preset.set(preset);
    this.today.set(daysAgo(0));
    switch (preset) {
      case 'any':
        return this.range.set(ANY_DATE);
      case 'today':
        return this.range.set({ from: daysAgo(0), to: daysAgo(0) });
      case 'yesterday':
        return this.range.set({ from: daysAgo(1), to: daysAgo(1) });
      case 'week':
        return this.range.set({ from: daysAgo(6), to: daysAgo(0) });
      // Se parte del filtro anterior para ajustarlo a mano
      case 'custom':
        return;
    }
  }

  /** Si las fechas quedan cruzadas, la otra se iguala a la que se acaba de cambiar. */
  protected setRange({ from, to }: DateRange, changed: keyof DateRange) {
    if (from && to && from > to) {
      if (changed === 'from') to = from;
      else from = to;
    }
    this.range.set({ from, to });
  }
}
