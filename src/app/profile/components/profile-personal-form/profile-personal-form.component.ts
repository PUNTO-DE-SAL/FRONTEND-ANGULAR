import { Component, computed, inject, input, linkedSignal, output, signal } from '@angular/core';
import { form, FormField, FormRoot } from '@angular/forms/signals';
import { firstValueFrom } from 'rxjs';

import { ProfileService } from '@profile/services/profile.service';
import { ProfileResponse } from '@profile/interfaces/profile.interface';
import { FieldErrorComponent } from '@shared/components/field-error/field-error.component';
import { serverError } from '@shared/utils/http-error.utils';

@Component({
  selector: 'app-profile-personal-form',
  imports: [FormField, FormRoot, FieldErrorComponent],
  templateUrl: './profile-personal-form.component.html',
})
export class ProfilePersonalFormComponent {
  private readonly service = inject(ProfileService);

  readonly profile = input.required<ProfileResponse>();
  readonly saved = output<ProfileResponse>();

  protected readonly success = signal(false);

  // Guardar otra sección renueva el perfil: si estos datos no cambiaron, se respeta lo escrito
  private readonly savedData = computed(
    () => {
      const { name, lastname, phone } = this.profile();
      return { name: name ?? '', lastname: lastname ?? '', phone: phone ?? '' };
    },
    { equal: (a, b) => a.name === b.name && a.lastname === b.lastname && a.phone === b.phone },
  );

  protected readonly personalForm = form(
    linkedSignal(() => this.savedData()),
    { submission: { action: () => this.save() } },
  );

  private async save() {
    this.success.set(false);
    try {
      this.saved.emit(
        await firstValueFrom(this.service.updatePersonal(this.personalForm().value())),
      );
      this.success.set(true);
      return null;
    } catch (error) {
      return serverError(error, 'Error al actualizar los datos.');
    }
  }
}
