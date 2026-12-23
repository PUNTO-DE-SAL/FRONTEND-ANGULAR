import { Component, CUSTOM_ELEMENTS_SCHEMA, computed, output, signal, viewChild, ElementRef, ChangeDetectionStrategy } from '@angular/core';

export interface DateRange { from: string; to: string; }

@Component({
  selector: 'app-reports-filter',
  standalone: true,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './reports-filter.component.html',
})
export class ReportsFilterComponent {
  apply = output<DateRange>();

  callyPopover = viewChild<ElementRef>('callyPopover');

  private today = new Date();
  rangeValue    = signal(`${this.daysAgo(6)}/${this.formatDate(this.today)}`);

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
    const from = this.daysAgo(days - 1);
    const to   = this.formatDate(this.today);
    this.rangeValue.set(`${from}/${to}`);
    this.apply.emit({ from, to });
  }

  onCalendarChange(event: Event) {
    const value = ((event.target as any).value as string) ?? '';
    this.rangeValue.set(value);
    const [from, to] = value.split('/');
    if (from && to) {
      this.apply.emit({ from, to });
      this.callyPopover()?.nativeElement.hidePopover();
    }
  }

  private daysAgo(n: number): string {
    const d = new Date(this.today);
    d.setDate(d.getDate() - n);
    return this.formatDate(d);
  }

  private formatDate(d: Date): string {
    return d.toISOString().split('T')[0];
  }

  private toDisplay(iso: string): string {
    const [y, m, d] = iso.split('-');
    return `${d}/${m}/${y}`;
  }
}
