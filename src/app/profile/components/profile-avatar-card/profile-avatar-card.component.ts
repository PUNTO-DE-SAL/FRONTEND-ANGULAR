import { Component, computed, input, ChangeDetectionStrategy } from '@angular/core';
import { ProfileResponse } from '@profile/interfaces/profile.interface';

@Component({
  selector: 'app-profile-avatar-card',
  standalone: true,
  imports: [],
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './profile-avatar-card.component.html',
})
export class ProfileAvatarCardComponent {
  profile = input.required<ProfileResponse>();

  initials = computed(() => {
    const p = this.profile();
    return (
      `${p.name?.charAt(0) ?? ''}${p.lastname?.charAt(0) ?? ''}`.toUpperCase() ||
      '?'
    );
  });

  roleLabel = computed(() => this.mapJob(this.profile().role));
  jobLabel = computed(() =>
    this.profile().jobTitle ? this.mapJob(this.profile().jobTitle!) : null,
  );

  lastLoginText = computed(() => {
    const iso = this.profile().lastLogin;
    if (!iso) return 'Nunca';
    return new Date(iso).toLocaleString('es-PE', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  });

  private mapJob(key: string): string {
    const map: Record<string, string> = {
      ADMINISTRADOR: 'Administrador',
      GERENTE: 'Gerente',
      CAJERO: 'Cajero',
      COCINERO: 'Cocinero',
      MESERO: 'Mesero',
    };
    return map[key] ?? key;
  }
}
