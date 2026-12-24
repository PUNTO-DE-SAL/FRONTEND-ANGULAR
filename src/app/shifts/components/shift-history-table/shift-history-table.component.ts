import { Component, input, output } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { Shift } from '@shifts/interfaces/shift.interface';
import { SkeletonComponent } from '@shared/components/skeleton/skeleton.component';

@Component({
  selector: 'app-shift-history-table',
  imports: [SkeletonComponent, DatePipe, DecimalPipe],
  templateUrl: './shift-history-table.component.html',
})
export class ShiftHistoryTableComponent {
  shifts = input<Shift[]>([]);
  loading = input<boolean>(false);
  hasActiveShift = input<boolean>(false);

  openShift = output<void>();

  differenceClass(diff: number | null): string {
    if (diff === null) return '';
    if (diff > 0) return 'text-success';
    if (diff < 0) return 'text-error';
    return 'text-base-content/50';
  }

  diffSign(diff: number | null): string {
    if (diff === null || diff === 0) return '';
    return diff > 0 ? '+' : '';
  }
}
