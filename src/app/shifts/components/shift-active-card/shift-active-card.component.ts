import { Component, input, output } from '@angular/core';
import { DatePipe } from '@angular/common';
import { Shift } from '@shifts/interfaces/shift.interface';

@Component({
  selector: 'app-shift-active-card',
  standalone: true,
  imports: [DatePipe],
  templateUrl: './shift-active-card.component.html',
})
export class ShiftActiveCardComponent {
  shift = input<Shift | null>(null);
  loading = input<boolean>(false);

  openShift = output<void>();
  closeShift = output<void>();
}
