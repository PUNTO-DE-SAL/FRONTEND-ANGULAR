import { Component, inject } from '@angular/core';
import { AuthService } from '@src/app/auth/services/auth.service';
import { AWAY_TIMEOUT_MINUTES } from '@shared/services/inactivity.service';

@Component({
  selector: 'app-session-warning',
  templateUrl: './session-warning.component.html',
})
export class SessionWarningComponent {
  readonly auth = inject(AuthService);
  protected readonly awayMinutes = AWAY_TIMEOUT_MINUTES;
}
