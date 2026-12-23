import { Component, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ProfileService } from '@profile/services/profile.service';
import { ProfileResponse } from '@profile/interfaces/profile.interface';
import { ProfileAvatarCardComponent } from '@profile/components/profile-avatar-card/profile-avatar-card.component';
import { ProfilePersonalFormComponent } from '@profile/components/profile-personal-form/profile-personal-form.component';
import { ProfileAccountFormComponent } from '@profile/components/profile-account-form/profile-account-form.component';
import { ProfilePasswordFormComponent } from '@profile/components/profile-password-form/profile-password-form.component';

@Component({
  selector: 'app-profile-page',
  standalone: true,
  imports: [
    RouterLink,
    ProfileAvatarCardComponent,
    ProfilePersonalFormComponent,
    ProfileAccountFormComponent,
    ProfilePasswordFormComponent,
  ],
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './profile-page.component.html',
})
export class ProfilePageComponent {
  private profileService = inject(ProfileService);

  profile = signal<ProfileResponse | null>(null);
  loading = signal(true);
  loadError = signal<string | null>(null);

  constructor() {
    this.loadProfile();
  }

  reload() {
    this.loading.set(true);
    this.loadError.set(null);
    this.profile.set(null);
    this.loadProfile();
  }

  onSaved(data: ProfileResponse) {
    this.profile.set(data);
  }

  private loadProfile() {
    this.profileService.getProfile().subscribe({
      next: (data) => {
        this.profile.set(data);
        this.loading.set(false);
      },
      error: (e) => {
        this.loadError.set(
          e?.error?.message ??
            `Error al cargar el perfil (${e?.status ?? 'sin conexión'}).`,
        );
        this.loading.set(false);
      },
    });
  }
}
