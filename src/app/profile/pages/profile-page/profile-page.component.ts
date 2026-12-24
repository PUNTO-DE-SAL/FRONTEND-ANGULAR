import { Component, computed, inject } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { ProfileService } from '@profile/services/profile.service';
import { ProfileResponse } from '@profile/interfaces/profile.interface';
import { ProfileAvatarCardComponent } from '@profile/components/profile-avatar-card/profile-avatar-card.component';
import { ProfilePersonalFormComponent } from '@profile/components/profile-personal-form/profile-personal-form.component';
import { ProfileAccountFormComponent } from '@profile/components/profile-account-form/profile-account-form.component';
import { ProfilePasswordFormComponent } from '@profile/components/profile-password-form/profile-password-form.component';
import { errorMessage } from '@shared/utils/http-error.utils';
import { SkeletonComponent } from '@shared/components/skeleton/skeleton.component';

@Component({
  selector: 'app-profile-page',
  imports: [
    SkeletonComponent,
    RouterLink,
    ProfileAvatarCardComponent,
    ProfilePersonalFormComponent,
    ProfileAccountFormComponent,
    ProfilePasswordFormComponent,
  ],
  templateUrl: './profile-page.component.html',
})
export class ProfilePageComponent {
  private readonly profileService = inject(ProfileService);

  protected readonly profile = rxResource({ stream: () => this.profileService.getProfile() });

  protected readonly loadError = computed(() => {
    const error = this.profile.error();
    return error ? errorMessage(error, 'Error al cargar el perfil.') : null;
  });

  protected onSaved(profile: ProfileResponse) {
    this.profile.set(profile);
  }
}
