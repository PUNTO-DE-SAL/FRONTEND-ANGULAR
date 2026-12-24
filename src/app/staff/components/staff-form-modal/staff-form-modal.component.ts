import { Component, computed, inject, input, linkedSignal, output, signal } from '@angular/core';
import { disabled, email, form, FormField, FormRoot, pattern, required, validate } from '@angular/forms/signals';
import { firstValueFrom } from 'rxjs';

import { AuthService } from '@auth/services/auth.service';
import { FieldErrorComponent } from '@shared/components/field-error/field-error.component';
import { notBlank } from '@shared/utils/form-rules.utils';
import { serverError } from '@shared/utils/http-error.utils';
import {
  STAFF_ROLE_HINTS,
  STAFF_ROLE_LABELS,
  STAFF_ROLES,
  StaffMember,
  StaffRole,
} from '../../interfaces/staff.interface';
import { StaffService } from '../../services/staff.service';

const PHONE_PREFIX = '+51';
/** Las mismas reglas que comprueba el servidor. */
const PASSWORD_PATTERN = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z\d\s])\S{8,20}$/;

interface StaffForm {
  name: string;
  lastname: string;
  phone: string;
  username: string;
  email: string;
  role: StaffRole;
  active: boolean;
  password: string;
}

/** Crea la cuenta de una persona o, si recibe una, la edita. */
@Component({
  selector: 'app-staff-form-modal',
  imports: [FormField, FormRoot, FieldErrorComponent],
  templateUrl: './staff-form-modal.component.html',
})
export class StaffFormModalComponent {
  private readonly service = inject(StaffService);
  private readonly auth = inject(AuthService);

  readonly member = input<StaffMember | null>(null);

  readonly saved = output<void>();
  readonly cancelled = output<void>();

  protected readonly roles = STAFF_ROLES;
  protected readonly roleLabels = STAFF_ROLE_LABELS;
  protected readonly roleHints = STAFF_ROLE_HINTS;
  protected readonly showPassword = signal(false);

  /** Nadie cambia su propio acceso desde aquí: podría quedarse fuera del sistema. */
  protected readonly isOwn = computed(
    () => !!this.member() && this.member()!.username === this.auth.user()?.username,
  );

  protected readonly staffForm = form(
    linkedSignal<StaffForm>(() => {
      const member = this.member();
      return {
        name: member?.name ?? '',
        lastname: member?.lastname ?? '',
        phone: (member?.phone ?? '').replace(PHONE_PREFIX, ''),
        username: member?.username ?? '',
        email: member?.email ?? '',
        role: member?.role ?? 'MESERO',
        active: member?.active ?? true,
        password: '',
      };
    }),
    (path) => {
      notBlank(path.name, 'Ingresa el nombre.');
      notBlank(path.lastname, 'Ingresa el apellido.');
      required(path.phone, { message: 'Ingresa el teléfono.' });
      pattern(path.phone, /^\d{9}$/, { message: 'Debe tener 9 dígitos.' });
      required(path.username, { message: 'Ingresa el usuario.' });
      pattern(path.username, /^[A-Za-z0-9._-]{4,30}$/, {
        message: 'De 4 a 30 letras, números, puntos o guiones, sin espacios.',
      });
      required(path.email, { message: 'Ingresa el correo.' });
      email(path.email, { message: 'El correo no es válido.' });
      validate(path.password, ({ value }) => {
        if (!value() && this.member()) return null;
        return PASSWORD_PATTERN.test(value())
          ? null
          : {
              kind: 'password',
              message: 'De 8 a 20 caracteres, con mayúscula, minúscula, número y símbolo, sin espacios.',
            };
      });
      disabled(path.username, () => this.isOwn());
      disabled(path.role, () => this.isOwn());
      disabled(path.active, () => this.isOwn());
      disabled(path.password, () => this.isOwn());
    },
    { submission: { action: () => this.save() } },
  );

  private async save() {
    const { phone, password, ...data } = this.staffForm().value();
    const member = this.member();
    const request = {
      ...data,
      name: data.name.trim(),
      lastname: data.lastname.trim(),
      phone: PHONE_PREFIX + phone,
      password: password || null,
    };
    try {
      await firstValueFrom(
        member ? this.service.update(member.id, request) : this.service.create(request),
      );
      this.saved.emit();
      return null;
    } catch (error) {
      return serverError(error, 'No se pudo guardar la cuenta');
    }
  }
}
