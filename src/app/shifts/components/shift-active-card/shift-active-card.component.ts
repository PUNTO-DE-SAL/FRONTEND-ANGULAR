import { Component, input, output } from '@angular/core';
import { DatePipe } from '@angular/common';
import { Shift } from '@shifts/interfaces/shift.interface';
import { SkeletonComponent } from '@shared/components/skeleton/skeleton.component';

@Component({
  selector: 'app-shift-active-card',
  imports: [SkeletonComponent, DatePipe],
  templateUrl: './shift-active-card.component.html',
})
export class ShiftActiveCardComponent {
  shift = input<Shift | null>(null);
  loading = input<boolean>(false);

  openShift = output<void>();
  closeShift = output<void>();
}
