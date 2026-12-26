import { provideHttpClient, withXhr } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { Client } from '../../interfaces/client.interface';
import { ClientSelectorComponent } from './client-selector.component';

describe('ClientSelectorComponent', () => {
  const rosa = { id: 7, name: 'Rosa', lastname: null, documentNumber: null, documentVerified: false };

  const setup = async (clients: object[] = [], openWith?: object) => {
    TestBed.configureTestingModule({
      providers: [provideZonelessChangeDetection(), provideHttpClient(withXhr()), provideHttpClientTesting(), provideRouter([])],
    });
    const fixture = TestBed.createComponent(ClientSelectorComponent);
    const chosen: Client[] = [];
    fixture.componentInstance.clientSelected.subscribe((client) => chosen.push(client));
    fixture.componentInstance.open(openWith as Client);
    const http = TestBed.inject(HttpTestingController);
    const settle = async () => {
      fixture.detectChanges();
      await new Promise((resolve) => setTimeout(resolve));
      fixture.detectChanges();
    };
    const page = (content: object[]) => ({ content, totalPages: 1, empty: !content.length });
    await settle();
    http.expectOne((r) => r.url.endsWith('/customers')).flush(page(clients));
    await settle();
    const element: HTMLElement = fixture.nativeElement;
    const button = (text: string) =>
      [...element.querySelectorAll('button')].find((b) => b.textContent!.includes(text))!;
    const type = (selector: string, text: string) => {
      const field = element.querySelector<HTMLInputElement>(selector)!;
      field.value = text;
      field.dispatchEvent(new Event('input'));
    };
    const noLookup = () => http.expectNone((r) => r.url.includes('/factiliza/'));
    return { http, element, chosen, settle, button, type, noLookup };
  };

  const dni = { success: true, data: { nombres: 'ROSA', apellido_paterno: 'RIOS', apellido_materno: 'PAZ' } };

  it('elige un cliente nuevo solo con su nombre, sin consultar', async () => {
    const { http, chosen, settle, button, type, noLookup } = await setup();
    type('.pds-search-input', 'Rosa');
    await settle();
    button('Usar "Rosa"').click();
    http.expectOne((r) => r.method === 'POST' && r.url.endsWith('/customers')).flush(rosa);
    await settle();
    expect(chosen).toEqual([rosa]);
    noLookup();
  });

  it('no ofrece crear un cliente con un número como nombre', async () => {
    const { settle, button, type } = await setup();
    type('.pds-search-input', '7000');
    await settle();
    expect(button('solo con su nombre')).toBeUndefined();
  });

  it('exige consultar el DNI escrito a mano antes de elegir al cliente', async () => {
    const typed = { ...rosa, documentNumber: '70000001' };
    const { http, element, chosen, settle, button } = await setup([typed]);
    element.querySelector<HTMLElement>('app-client-list > div')!.click();
    await settle();
    button('Consultar documento').click();
    await settle();

    button('Guardar cambios').click();
    await settle();
    http.expectNone((r) => r.method === 'PUT');
    expect(element.textContent).toContain('Consulta el documento');

    button('Consultar').click();
    http.expectOne((r) => r.url.endsWith('/customers/search')).flush([typed]);
    await settle();
    http.expectOne((r) => r.url.endsWith('/factiliza/consultar/dni/70000001')).flush(dni);
    await settle();
    expect(element.textContent).toContain('Documento consultado');

    button('Guardar cambios').click();
    await settle();
    const saved = http.expectOne((r) => r.method === 'PUT' && r.url.endsWith('/customers/7'));
    expect(saved.request.body).toMatchObject({ lastname: 'RIOS PAZ', documentNumber: '70000001' });
    saved.flush({ ...typed, documentVerified: true });
    await settle();
    expect(chosen[0].documentVerified).toBe(true);
  });

  it('elige sin consultar de nuevo un DNI ya consultado', async () => {
    const { element, chosen, settle, button, noLookup } = await setup([
      { ...rosa, documentNumber: '70000001', documentVerified: true },
    ]);
    element.querySelector<HTMLElement>('app-client-list > div')!.click();
    await settle();
    button('Confirmar Cliente').click();
    expect(chosen.length).toBe(1);
    noLookup();
  });

  it('no gasta la consulta si el DNI ya es de otro cliente', async () => {
    const { http, element, settle, button, type, noLookup } = await setup([], rosa);
    type('#client-document', '70000009');
    await settle();
    button('Consultar').click();
    http
      .expectOne((r) => r.url.endsWith('/customers/search'))
      .flush([{ id: 3, name: 'Luis', lastname: 'Paz', documentNumber: '70000009' }]);
    await settle();
    expect(element.textContent).toContain('ya es de Luis Paz');
    noLookup();
  });
});
