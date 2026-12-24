import { Component, inject, signal } from '@angular/core';
import { form, FormField, FormRoot, required, validate } from '@angular/forms/signals';
import { firstValueFrom } from 'rxjs';

import { ProfileService } from '@profile/services/profile.service';
import { FieldErrorComponent } from '@shared/components/field-error/field-error.component';
import { serverError } from '@shared/utils/http-error.utils';

const EMPTY = { currentPassword: '', newPassword: '', confirmPassword: '' };

@Component({
  selector: 'app-profile-password-form',
  imports: [FormField, FormRoot, FieldErrorComponent],
  templateUrl: './profile-password-form.component.html',
})
export class ProfilePasswordFormComponent {
  private readonly service = inject(ProfileService);

  protected readonly success = signal(false);

  protected readonly passwordForm = form(
    signal(EMPTY),
    (path) => {
      required(path.currentPassword, { message: 'Ingresa tu contraseña actual.' });
      required(path.newPassword, { message: 'Ingresa la nueva contraseña.' });
      validate(path.confirmPassword, ({ value, valueOf }) =>
        value() === valueOf(path.newPassword)
          ? null
          : { kind: 'mismatch', message: 'Las contraseñas no coinciden.' },
      );
    },
    { submission: { action: () => this.save() } },
  );

  private async save() {
    const { currentPassword, newPassword } = this.passwordForm().value();
    this.success.set(false);
    try {
      await firstValueFrom(this.service.updatePassword({ currentPassword, newPassword }));
      this.passwordForm().reset(EMPTY);
      this.success.set(true);
      return null;
    } catch (error) {
      return serverError(error, 'Error al cambiar la contraseña.');
    }
  }
}
