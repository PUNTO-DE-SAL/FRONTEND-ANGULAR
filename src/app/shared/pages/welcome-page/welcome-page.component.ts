import { Component, inject, ChangeDetectionStrategy } from '@angular/core';
import { environment } from '../../../../environments/environment';

@Component({
  selector: 'app-welcome-page',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './welcome-page.component.html',
})
export default class WelcomePageComponent {
  envs = environment;
}
