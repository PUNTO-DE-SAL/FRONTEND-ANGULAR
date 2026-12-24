import { Component, inject, linkedSignal, signal } from '@angular/core';
import { form, FormField, FormRoot, minLength, pattern, required } from '@angular/forms/signals';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';

import { AuthService } from '@auth/services/auth.service';
import { InactivityService } from '@shared/services/inactivity.service';
import { environment } from '@environments/environment';

const PASSWORD_PATTERN = /^(?=.*[A-Za-z])(?=.*\d)[A-Za-z\d@$!%*#?&]{8,20}$/;

@Component({
  selector: 'app-login-page',
  imports: [FormField, FormRoot],
  templateUrl: './login-page.component.html',
})
export class LoginPageComponent {
  private readonly auth = inject(AuthService);
  private readonly inactivity = inject(InactivityService);
  private readonly router = inject(Router);

  protected readonly companyName = environment.companyName;
  protected readonly showPassword = signal(false);

  private readonly credentials = signal({ username: '', password: '' });

  /** El aviso desaparece en cuanto el usuario corrige los datos. */
  protected readonly hasError = linkedSignal({
    source: this.credentials,
    computation: () => false,
  });

  protected readonly loginForm = form(
    this.credentials,
    (path) => {
      required(path.username);
      minLength(path.username, 4);
      required(path.password);
      pattern(path.password, PASSWORD_PATTERN);
    },
    {
      submission: {
        action: () => this.login(),
        onInvalid: () => this.hasError.set(true),
      },
    },
  );

  protected togglePasswordVisibility() {
    this.showPassword.update((visible) => !visible);
  }

  private async login() {
    const { username, password } = this.credentials();

    if (await firstValueFrom(this.auth.login(username, password))) {
      this.inactivity.start();
      this.router.navigateByUrl('/dashboard');
      return;
    }

    this.credentials.update((current) => ({ ...current, password: '' }));
    this.hasError.set(true);
  }
}
