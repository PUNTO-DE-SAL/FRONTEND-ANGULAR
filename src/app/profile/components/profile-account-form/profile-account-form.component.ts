import {
  Component,
  effect,
  inject,
  input,
  output,
  signal,
  ChangeDetectionStrategy
} from '@angular/core';
import { ProfileService } from '@profile/services/profile.service';
import { ProfileResponse } from '@profile/interfaces/profile.interface';

@Component({
  selector: 'app-profile-account-form',
  standalone: true,
  imports: [],
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './profile-account-form.component.html',
})
export class ProfileAccountFormComponent {
  private service = inject(ProfileService);

  profile = input.required<ProfileResponse>();
  saved = output<ProfileResponse>();

  username = signal('');
  email = signal('');

  usernameLoading = signal(false);
  usernameSuccess = signal<string | null>(null);
  usernameError = signal<string | null>(null);

  emailLoading = signal(false);
  emailSuccess = signal<string | null>(null);
  emailError = signal<string | null>(null);

  constructor() {
    effect(() => {
      const p = this.profile();
      this.username.set(p.username);
      this.email.set(p.email);
    });
  }

  setUsername(v: string) {
    this.username.set(v);
  }
  setEmail(v: string) {
    this.email.set(v);
  }

  saveUsername() {
    this.usernameLoading.set(true);
    this.usernameSuccess.set(null);
    this.usernameError.set(null);
    this.service.updateUsername(this.username()).subscribe({
      next: (data) => {
        this.usernameLoading.set(false);
        this.usernameSuccess.set('Usuario actualizado.');
        this.saved.emit(data);
      },
      error: (e) => {
        this.usernameLoading.set(false);
        this.usernameError.set(
          e?.error?.message ?? 'Error al actualizar el usuario.',
        );
      },
    });
  }

  saveEmail() {
    this.emailLoading.set(true);
    this.emailSuccess.set(null);
    this.emailError.set(null);
    this.service.updateEmail(this.email()).subscribe({
      next: (data) => {
        this.emailLoading.set(false);
        this.emailSuccess.set('Correo actualizado.');
        this.saved.emit(data);
      },
      error: (e) => {
        this.emailLoading.set(false);
        this.emailError.set(
          e?.error?.message ?? 'Error al actualizar el correo.',
        );
      },
    });
  }
}
