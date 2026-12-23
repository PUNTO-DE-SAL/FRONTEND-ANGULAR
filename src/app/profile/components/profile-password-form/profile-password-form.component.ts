import { Component, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { ProfileService } from '@profile/services/profile.service';

@Component({
  selector: 'app-profile-password-form',
  standalone: true,
  imports: [],
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './profile-password-form.component.html',
})
export class ProfilePasswordFormComponent {
  private service = inject(ProfileService);

  form = signal({ currentPassword: '', newPassword: '', confirmPassword: '' });

  loading = signal(false);
  success = signal<string | null>(null);
  error = signal<string | null>(null);

  patchForm(
    partial: Partial<{
      currentPassword: string;
      newPassword: string;
      confirmPassword: string;
    }>,
  ) {
    this.form.update((f) => ({ ...f, ...partial }));
  }

  save() {
    const { currentPassword, newPassword, confirmPassword } = this.form();
    if (newPassword !== confirmPassword) {
      this.error.set('Las contraseñas no coinciden.');
      return;
    }
    this.loading.set(true);
    this.success.set(null);
    this.error.set(null);
    this.service.updatePassword({ currentPassword, newPassword }).subscribe({
      next: () => {
        this.loading.set(false);
        this.success.set('Contraseña actualizada correctamente.');
        this.form.set({
          currentPassword: '',
          newPassword: '',
          confirmPassword: '',
        });
      },
      error: (e) => {
        this.loading.set(false);
        this.error.set(e?.error?.message ?? 'Error al cambiar la contraseña.');
      },
    });
  }
}
