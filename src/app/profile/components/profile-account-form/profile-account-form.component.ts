import { Component, computed, inject, input, linkedSignal, output, signal } from '@angular/core';
import { email, form, FormField, FormRoot, required } from '@angular/forms/signals';
import { firstValueFrom } from 'rxjs';

import { ProfileService } from '@profile/services/profile.service';
import { ProfileResponse } from '@profile/interfaces/profile.interface';
import { FieldErrorComponent } from '@shared/components/field-error/field-error.component';
import { serverError } from '@shared/utils/http-error.utils';

@Component({
  selector: 'app-profile-account-form',
  imports: [FormField, FormRoot, FieldErrorComponent],
  templateUrl: './profile-account-form.component.html',
})
export class ProfileAccountFormComponent {
  private readonly service = inject(ProfileService);

  readonly profile = input.required<ProfileResponse>();
  readonly saved = output<ProfileResponse>();

  // Cada campo sigue solo a su propio dato: guardar uno no descarta lo escrito en el otro
  private readonly savedUsername = computed(() => this.profile().username);
  private readonly savedEmail = computed(() => this.profile().email);

  protected readonly usernameSuccess = signal(false);
  protected readonly emailSuccess = signal(false);

  protected readonly usernameForm = form(
    linkedSignal(() => ({ username: this.savedUsername() ?? '' })),
    (path) => required(path.username, { message: 'Ingresa un nombre de usuario.' }),
    { submission: { action: (field) => this.saveUsername(field.username().value()) } },
  );

  protected readonly emailForm = form(
    linkedSignal(() => ({ email: this.savedEmail() ?? '' })),
    (path) => {
      required(path.email, { message: 'Ingresa un correo.' });
      email(path.email, { message: 'El correo no es válido.' });
    },
    { submission: { action: (field) => this.saveEmail(field.email().value()) } },
  );

  private async saveUsername(username: string) {
    this.usernameSuccess.set(false);
    try {
      this.saved.emit(await firstValueFrom(this.service.updateUsername(username)));
      this.usernameSuccess.set(true);
      return null;
    } catch (error) {
      return serverError(error, 'Error al actualizar el usuario.');
    }
  }

  private async saveEmail(address: string) {
    this.emailSuccess.set(false);
    try {
      this.saved.emit(await firstValueFrom(this.service.updateEmail(address)));
      this.emailSuccess.set(true);
      return null;
    } catch (error) {
      return serverError(error, 'Error al actualizar el correo.');
    }
  }
}
