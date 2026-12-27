import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, linkedSignal, signal } from '@angular/core';
import { form, FormField, FormRoot, required } from '@angular/forms/signals';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';

import { AuthService } from '@auth/services/auth.service';
import { InactivityService } from '@shared/services/inactivity.service';
import { ServerWakeService } from '@shared/services/server-wake.service';
import { errorMessage } from '@shared/utils/http-error.utils';
import { environment } from '@environments/environment';

@Component({
  selector: 'app-login-page',
  imports: [FormField, FormRoot],
  templateUrl: './login-page.component.html',
})
export class LoginPageComponent {
  private readonly auth = inject(AuthService);
  private readonly inactivity = inject(InactivityService);
  private readonly router = inject(Router);

  private readonly wake = inject(ServerWakeService);

  protected readonly waking = this.wake.waking;
  protected readonly companyName = environment.companyName;
  protected readonly showPassword = signal(false);

  private readonly credentials = signal({ username: '', password: '' });

  /** El aviso desaparece en cuanto el usuario corrige los datos. */
  protected readonly error = linkedSignal<unknown, string | null>({
    source: this.credentials,
    computation: () => null,
  });

  protected readonly loginForm = form(
    this.credentials,
    (path) => {
      required(path.username);
      required(path.password);
    },
    {
      submission: {
        action: () => this.login(),
        onInvalid: () => this.error.set('Escribe tu usuario y tu contraseña.'),
      },
    },
  );

  constructor() {
    // Lo despierta al abrir la pantalla: arranca mientras se escriben los datos
    this.wake.whenReady().subscribe();
  }

  protected togglePasswordVisibility() {
    this.showPassword.update((visible) => !visible);
  }

  private async login() {
    const { username, password } = this.credentials();
    try {
      await firstValueFrom(this.auth.login(username.trim(), password));
    } catch (error) {
      this.credentials.update((current) => ({ ...current, password: '' }));
      this.error.set(
        error instanceof HttpErrorResponse && error.status === 400
          ? 'Usuario o contraseña incorrectos.'
          : errorMessage(error, 'No se pudo iniciar sesión. Inténtalo de nuevo.'),
      );
      return;
    }

    this.inactivity.start();
    // El botón sigue ocupado hasta que abre el panel
    await this.router.navigateByUrl('/dashboard');
  }
}
