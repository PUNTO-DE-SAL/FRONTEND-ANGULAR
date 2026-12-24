import { Component, CUSTOM_ELEMENTS_SCHEMA, computed, output, signal, viewChild, ElementRef } from '@angular/core';
import { daysAgo } from '@shared/utils/date-range.utils';

export interface DateRange { from: string; to: string; }

@Component({
  selector: 'app-reports-filter',
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './reports-filter.component.html',
})
export class ReportsFilterComponent {
  apply = output<DateRange>();

  callyPopover = viewChild<ElementRef>('callyPopover');

  rangeValue    = signal(`${daysAgo(6)}/${daysAgo(0)}`);

  from = computed(() => this.rangeValue().split('/')[0] ?? '');
  to   = computed(() => this.rangeValue().split('/')[1] ?? '');

  displayText = computed(() => {
    const f = this.from();
    const t = this.to();
    if (!f) return 'Seleccionar período';
    if (!t) return this.toDisplay(f);
    return `${this.toDisplay(f)}  →  ${this.toDisplay(t)}`;
  });

  setPreset(days: number) {
    const from = daysAgo(days - 1);
    const to   = daysAgo(0);
    this.rangeValue.set(`${from}/${to}`);
    this.apply.emit({ from, to });
  }

  onCalendarChange(event: Event) {
    const value = (event.target as HTMLInputElement).value;
    this.rangeValue.set(value);
    const [from, to] = value.split('/');
    if (from && to) {
      this.apply.emit({ from, to });
      this.callyPopover()?.nativeElement.hidePopover();
    }
  }

  private toDisplay(iso: string): string {
    const [y, m, d] = iso.split('-');
    return `${d}/${m}/${y}`;
  }
}
