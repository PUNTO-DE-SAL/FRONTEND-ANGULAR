import { HttpClient, provideHttpClient, withInterceptors, withXhr } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { effect, Injector, provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { AuthService } from '@auth/services/auth.service';
import { authInterceptor } from './auth.interceptor';

const token = (secondsLeft: number, id = 'a') => `x.${btoa(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + secondsLeft, id }))}.x`;

describe('authInterceptor', () => {
    let http: HttpClient;
    let backend: HttpTestingController;
    let auth: AuthService;

    const start = (accessToken: string) => {
        localStorage.setItem('access-token', accessToken);
        localStorage.setItem('refresh-token', 'refresh');
        localStorage.setItem('user-data', '{"username":"cajero"}');
        TestBed.configureTestingModule({
            providers: [
                provideZonelessChangeDetection(),
                provideRouter([]),
                provideHttpClient(withXhr(), withInterceptors([authInterceptor])),
                provideHttpClientTesting(),
            ],
        });
        http = TestBed.inject(HttpClient);
        backend = TestBed.inject(HttpTestingController);
        auth = TestBed.inject(AuthService);
    };
    const refreshCall = () => backend.expectOne((r) => r.url.endsWith('/auth/refresh-token'));

    afterEach(() => {
        backend.verify();
        localStorage.clear();
    });

    it('renueva un token vencido una sola vez y luego envía las peticiones', () => {
        start(token(-60));
        const fresh = token(300, 'b');
        http.get('/uno').subscribe();
        http.get('/dos').subscribe();

        refreshCall().flush({ accessToken: fresh, refreshToken: 'refresh' });

        for (const url of ['/uno', '/dos']) {
            const request = backend.expectOne(url);
            expect(request.request.headers.get('Authorization')).toBe(`Bearer ${fresh}`);
            request.flush({});
        }
    });

    it('cancelar la petición que inició la renovación no bloquea a las demás', () => {
        start(token(-60));
        http.get('/cancelada').subscribe().unsubscribe();
        let done = false;
        http.get('/otra').subscribe(() => (done = true));

        refreshCall().flush({ accessToken: token(300, 'b'), refreshToken: 'refresh' });
        backend.expectOne('/otra').flush({});

        expect(done).toBe(true);
    });

    it('conserva la sesión si la renovación falla por red y la cierra con 401', () => {
        start(token(-60));
        http.get('/uno').subscribe({ error: () => { } });
        refreshCall().error(new ProgressEvent('error'));
        expect(auth.getRefreshToken()).toBe('refresh');

        http.get('/uno').subscribe({ error: () => { } });
        refreshCall().flush({}, { status: 401, statusText: 'Unauthorized' });
        expect(auth.getAccessToken()).toBeNull();
    });

    it('un error de la petición original no cierra la sesión', () => {
        start(token(-60));
        let status = 0;
        http.get('/uno').subscribe({ error: (e) => (status = e.status) });
        refreshCall().flush({ accessToken: token(300, 'b'), refreshToken: 'refresh' });
        backend.expectOne('/uno').flush({}, { status: 409, statusText: 'Conflict' });

        expect(status).toBe(409);
        expect(auth.getAccessToken()).not.toBeNull();
    });

    it('renovar el token no repite el effect que hizo la petición', () => {
        start(token(-60));
        let runs = 0;
        effect(() => { runs++; http.get('/uno').subscribe(); }, { injector: TestBed.inject(Injector) });
        TestBed.tick();
        refreshCall().flush({ accessToken: token(60, 'b'), refreshToken: 'refresh' });
        backend.expectOne('/uno').flush({});
        TestBed.tick();

        expect(runs).toBe(1);
    });

    it('check-status conserva el refresh token cuando el servidor lo envía vacío', () => {
        start(token(300));
        auth.checkStatus().subscribe();
        backend
            .expectOne((r) => r.url.endsWith('/auth/check-status'))
            .flush({ tokens: { accessToken: token(300, 'c'), refreshToken: '' }, user: {} });
        expect(auth.getRefreshToken()).toBe('refresh');
    });

    it.each([[0, true], [503, true], [401, false]])('check-status con %i: conserva la sesión = %s', (status, kept) => {
        start(token(300));
        let result: boolean | undefined;
        auth.checkStatus().subscribe((ok) => (result = ok));
        const call = backend.expectOne((r) => r.url.endsWith('/auth/check-status'));
        if (status === 0) call.error(new ProgressEvent('error'));
        else call.flush({}, { status, statusText: 'x' });
        expect(result).toBe(kept);
        expect(!!auth.getAccessToken()).toBe(kept);
    });
});
