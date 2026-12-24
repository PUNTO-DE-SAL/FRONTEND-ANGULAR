import { DOCUMENT } from '@angular/common';
import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';

import { AuthService } from '@auth/services/auth.service';
import { InactivityService } from './inactivity.service';

const MINUTE = 60_000;

describe('InactivityService', () => {
  const doc = Object.assign(new EventTarget(), { visibilityState: 'visible' });
  const auth = {
    isAccessTokenExpiringSoon: vi.fn(),
    refreshAccessToken: vi.fn(),
    expireByInactivity: vi.fn(),
    invalidateFromExternal: vi.fn(),
  };
  let service: InactivityService;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.resetAllMocks();
    localStorage.clear();
    doc.visibilityState = 'visible';
    auth.isAccessTokenExpiringSoon.mockReturnValue(false);
    auth.refreshAccessToken.mockReturnValue(of(true));
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        { provide: AuthService, useValue: auth },
      ],
    });
    TestBed.overrideProvider(DOCUMENT, { useValue: doc });
    service = TestBed.inject(InactivityService);
    service.start();
  });

  afterEach(() => {
    service.stop();
    vi.useRealTimers();
  });

  it('no cierra la sesión con la página a la vista, aunque nadie la toque', () => {
    vi.advanceTimersByTime(60 * MINUTE);
    expect(auth.expireByInactivity).not.toHaveBeenCalled();
  });

  it('renueva el token antes de que venza, sin esperar otra petición', () => {
    auth.isAccessTokenExpiringSoon.mockReturnValue(true);
    vi.advanceTimersByTime(1000);
    expect(auth.refreshAccessToken).toHaveBeenCalledTimes(1);
  });

  it('cierra la sesión tras 10 minutos sin ver la página', () => {
    doc.visibilityState = 'hidden';
    vi.advanceTimersByTime(9 * MINUTE);
    expect(auth.expireByInactivity).not.toHaveBeenCalled();
    vi.advanceTimersByTime(MINUTE);
    expect(auth.expireByInactivity).toHaveBeenCalledTimes(1);
  });

  it('una pestaña oculta no cierra la sesión si otra está a la vista', () => {
    doc.visibilityState = 'hidden';
    vi.advanceTimersByTime(9 * MINUTE);
    localStorage.setItem('pds-last-seen', String(Date.now()));
    vi.advanceTimersByTime(9 * MINUTE);
    expect(auth.expireByInactivity).not.toHaveBeenCalled();
  });

  it('cierra la sesión si el equipo estuvo suspendido', () => {
    vi.setSystemTime(Date.now() + 30 * MINUTE);
    doc.dispatchEvent(new Event('visibilitychange'));
    expect(auth.expireByInactivity).toHaveBeenCalledTimes(1);
  });

  it('sin conexión conserva la sesión y reintenta con pausas', () => {
    auth.isAccessTokenExpiringSoon.mockReturnValue(true);
    auth.refreshAccessToken.mockReturnValue(throwError(() => new Error('sin red')));
    vi.advanceTimersByTime(MINUTE);
    expect(auth.refreshAccessToken.mock.calls.length).toBeLessThanOrEqual(4);
    expect(auth.invalidateFromExternal).not.toHaveBeenCalled();
  });

  it('avisa si la sesión fue revocada', () => {
    auth.isAccessTokenExpiringSoon.mockReturnValue(true);
    auth.refreshAccessToken.mockReturnValue(of(false));
    vi.advanceTimersByTime(1000);
    expect(auth.invalidateFromExternal).toHaveBeenCalledTimes(1);
  });
});
