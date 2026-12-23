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
  selector: 'app-profile-personal-form',
  standalone: true,
  imports: [],
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './profile-personal-form.component.html',
})
export class ProfilePersonalFormComponent {
  private service = inject(ProfileService);

  profile = input.required<ProfileResponse>();
  saved = output<ProfileResponse>();

  form = signal({ name: '', lastname: '', phone: '' });

  loading = signal(false);
  success = signal<string | null>(null);
  error = signal<string | null>(null);

  constructor() {
    effect(() => {
      const p = this.profile();
      this.form.set({
        name: p.name ?? '',
        lastname: p.lastname ?? '',
        phone: p.phone ?? '',
      });
    });
  }

  patchForm(
    partial: Partial<{ name: string; lastname: string; phone: string }>,
  ) {
    this.form.update((f) => ({ ...f, ...partial }));
  }

  save() {
    this.loading.set(true);
    this.success.set(null);
    this.error.set(null);
    this.service.updatePersonal(this.form()).subscribe({
      next: (data) => {
        this.loading.set(false);
        this.success.set('Datos actualizados correctamente.');
        this.saved.emit(data);
      },
      error: (e) => {
        this.loading.set(false);
        this.error.set(e?.error?.message ?? 'Error al actualizar los datos.');
      },
    });
  }
}
