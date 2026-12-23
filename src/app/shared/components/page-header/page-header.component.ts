import { Component, input, ChangeDetectionStrategy } from '@angular/core';

@Component({
  selector: 'app-page-header',
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './page-header.component.html',
})
export class PageHeaderComponent {
  icon     = input<string>('');
  title    = input.required<string>();
  subtitle = input<string>('');
}
