import { provideHttpClient, withXhr } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideZonelessChangeDetection, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { AuthService } from '@auth/services/auth.service';
import { StaffMember } from '../../interfaces/staff.interface';
import { StaffFormModalComponent } from './staff-form-modal.component';

const ANA: StaffMember = {
  id: 7, name: 'Ana', lastname: 'Ríos', phone: '+51911222333', username: 'ana.rios',
  email: 'ana@test.com', role: 'CAJERO', active: true, lastLogin: null,
};

describe('StaffFormModalComponent', () => {
  const setup = async (member: StaffMember | null, currentUser = 'admin') => {
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        provideHttpClient(withXhr()),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: { user: signal({ username: currentUser }) } },
      ],
    });
    const fixture = TestBed.createComponent(StaffFormModalComponent);
    fixture.componentRef.setInput('member', member);
    const saved = vi.fn();
    fixture.componentInstance.saved.subscribe(saved);
    await fixture.whenStable();

    const element: HTMLElement = fixture.nativeElement;
    const http = TestBed.inject(HttpTestingController);
    const field = (id: string) => element.querySelector<HTMLInputElement>(`#staff-${id}`)!;
    const write = (id: string, value: string) => {
      field(id).value = value;
      field(id).dispatchEvent(new Event('input'));
    };
    const settle = async () => {
      await new Promise((resolve) => setTimeout(resolve));
      await fixture.whenStable();
    };
    const submit = async () => {
      element.querySelector<HTMLButtonElement>('button[type=submit]')!.click();
      await settle();
    };
    return { element, http, field, write, submit, settle, saved };
  };

  it('crea la cuenta con el teléfono completo', async () => {
    const { http, write, submit, settle, saved } = await setup(null);
    write('name', ' Ana ');
    write('lastname', 'Ríos');
    write('phone', '911222333');
    write('email', 'ana@test.com');
    write('username', 'ana.rios');
    write('password', 'Mesero-2026');
    await submit();

    const request = http.expectOne(({ method, url }) => method === 'POST' && url.endsWith('/staff'));
    expect(request.request.body).toEqual({
      name: 'Ana', lastname: 'Ríos', phone: '+51911222333', email: 'ana@test.com',
      username: 'ana.rios', role: 'MESERO', active: true, password: 'Mesero-2026',
    });
    request.flush(ANA);
    await settle();
    expect(saved).toHaveBeenCalledOnce();
  });

  it('exige una contraseña válida solo al crear o al cambiarla', async () => {
    const { http, write, submit, element } = await setup(ANA);
    write('password', 'corta');
    await submit();
    http.verify();
    expect(element.textContent).toContain('De 8 a 20 caracteres');

    write('password', '');
    await submit();
    const request = http.expectOne(({ method, url }) => method === 'PUT' && url.endsWith('/staff/7'));
    expect(request.request.body).toMatchObject({ password: null, role: 'CAJERO', phone: '+51911222333' });
  });

  it('no deja cambiar el acceso propio, pero sí los datos personales', async () => {
    const { http, field, write, submit } = await setup(ANA, 'ana.rios');
    for (const id of ['username', 'role', 'password']) expect(field(id).disabled).toBe(true);
    expect(field('active')).toBeNull();

    write('phone', '911222334');
    await submit();
    const request = http.expectOne(({ method }) => method === 'PUT');
    expect(request.request.body).toMatchObject({
      username: 'ana.rios', role: 'CAJERO', active: true, password: null, phone: '+51911222334',
    });
  });

  it('muestra el motivo si el servidor la rechaza', async () => {
    const { http, submit, settle, saved, element } = await setup(ANA);
    await submit();
    http
      .expectOne(({ method }) => method === 'PUT')
      .flush({ message: 'Ese correo ya está en uso' }, { status: 409, statusText: 'Conflict' });
    await settle();
    expect(saved).not.toHaveBeenCalled();
    expect(element.textContent).toContain('Ese correo ya está en uso');
  });
});
