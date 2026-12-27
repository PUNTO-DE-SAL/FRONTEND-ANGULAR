import { HttpErrorResponse } from '@angular/common/http';
import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { NEVER, of, throwError } from 'rxjs';

import { AuthService } from '@auth/services/auth.service';
import { InactivityService } from '@shared/services/inactivity.service';
import { ServerWakeService } from '@shared/services/server-wake.service';
import { LoginPageComponent } from './login-page.component';

describe('LoginPageComponent', () => {
  const attempt = async (response: ReturnType<AuthService['login']>, password = 'Mesero-2026') => {
    const login = vi.fn(() => response);
    const navigateByUrl = vi.fn(async () => true);
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        { provide: AuthService, useValue: { login } },
        { provide: InactivityService, useValue: { start: vi.fn() } },
        { provide: ServerWakeService, useValue: { waking: () => false, whenReady: () => NEVER } },
        { provide: Router, useValue: { navigateByUrl } },
      ],
    });
    const fixture = TestBed.createComponent(LoginPageComponent);
    await fixture.whenStable();
    const element: HTMLElement = fixture.nativeElement;
    const [user, pass] = element.querySelectorAll('input');
    user.value = 'ana.rios';
    user.dispatchEvent(new Event('input'));
    pass.value = password;
    pass.dispatchEvent(new Event('input'));
    element.querySelector<HTMLButtonElement>('button[type=submit]')!.click();
    await new Promise((resolve) => setTimeout(resolve));
    await fixture.whenStable();
    return { login, navigateByUrl, alert: element.querySelector('[role=alert]')?.textContent?.trim() };
  };
  const failure = (status: number, message?: string) =>
    throwError(() => new HttpErrorResponse({ status, error: { message } }));

  it('entra con cualquier contraseña que el servidor acepte', async () => {
    const { login, navigateByUrl, alert } = await attempt(of(true));
    expect(login).toHaveBeenCalledWith('ana.rios', 'Mesero-2026');
    expect(navigateByUrl).toHaveBeenCalledWith('/dashboard');
    expect(alert).toBeUndefined();
  });

  it('avisa si los datos son incorrectos', async () => {
    const { navigateByUrl, alert } = await attempt(failure(400, 'Validation error'));
    expect(navigateByUrl).not.toHaveBeenCalled();
    expect(alert).toBe('Usuario o contraseña incorrectos.');
  });

  it('muestra cuánto esperar tras demasiados intentos', async () => {
    const message = 'Demasiados intentos fallidos. Vuelve a probar en 5 minutos';
    expect((await attempt(failure(429, message))).alert).toBe(message);
  });

  it('distingue la falta de conexión de una contraseña errada', async () => {
    expect((await attempt(failure(0))).alert).toContain('No hay conexión');
  });
});
