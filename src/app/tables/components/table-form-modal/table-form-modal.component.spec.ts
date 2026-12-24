import { provideHttpClient, withXhr } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { ContentTable, TableStatus } from '../../interfaces/table.interface';
import { TableFormModalComponent } from './table-form-modal.component';

const MESA: ContentTable = {
  id: 7, number: '12', capacity: 6, floor: 2, isActive: true, status: TableStatus.AVAILABLE,
};

describe('TableFormModalComponent', () => {
  const setup = async (table: ContentTable | null) => {
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        provideHttpClient(withXhr()),
        provideHttpClientTesting(),
      ],
    });
    const fixture = TestBed.createComponent(TableFormModalComponent);
    fixture.componentRef.setInput('table', table);
    const saved = vi.fn();
    const deleted = vi.fn();
    fixture.componentInstance.saved.subscribe(saved);
    fixture.componentInstance.deleted.subscribe(deleted);
    await fixture.whenStable();

    const element: HTMLElement = fixture.nativeElement;
    const http = TestBed.inject(HttpTestingController);
    const write = (id: string, value: string) => {
      const input = element.querySelector<HTMLInputElement>(`#${id}`)!;
      input.value = value;
      input.dispatchEvent(new Event('input'));
    };
    const settle = async () => {
      await new Promise((resolve) => setTimeout(resolve));
      await fixture.whenStable();
    };
    const click = async (selector: string) => {
      element.querySelector<HTMLButtonElement>(selector)!.click();
      await settle();
    };
    return { element, http, write, click, settle, saved, deleted };
  };

  it('crea la mesa con los datos escritos', async () => {
    const { http, write, click, settle, saved, element } = await setup(null);
    expect(element.textContent).not.toContain('Eliminar');
    write('table-number', '11');
    await click('button[type=submit]');

    const request = http.expectOne(({ method, url }) => method === 'POST' && url.endsWith('/tables'));
    expect(request.request.body).toEqual({ number: '11', capacity: 4, floor: 1 });
    request.flush({});
    await settle();
    expect(saved).toHaveBeenCalledOnce();
  });

  it('no envía un número de mesa inválido', async () => {
    const { http, write, click, element } = await setup(null);
    write('table-number', 'A1');
    await click('button[type=submit]');
    http.verify();
    expect(element.textContent).toContain('entre 1 y 999');
  });

  it('edita la mesa y muestra el motivo si el servidor la rechaza', async () => {
    const { http, write, click, settle, saved, element } = await setup(MESA);
    write('table-number', '1');
    await click('button[type=submit]');

    const request = http.expectOne(({ method, url }) => method === 'PUT' && url.endsWith('/tables/7'));
    expect(request.request.body).toEqual({ number: '1', capacity: 6, floor: 2 });
    request.flush({ message: 'Ya existe la mesa 1' }, { status: 409, statusText: 'Conflict' });
    await settle();
    expect(saved).not.toHaveBeenCalled();
    expect(element.textContent).toContain('Ya existe la mesa 1');
  });

  it('elimina solo después de confirmar', async () => {
    const { http, click, settle, deleted } = await setup(MESA);
    await click('.pds-modal-footer .pds-btn-danger');
    http.verify();

    await click('app-confirm-dialog .pds-btn-danger');
    http.expectOne(({ method, url }) => method === 'DELETE' && url.endsWith('/tables/7')).flush('ok');
    await settle();
    expect(deleted).toHaveBeenCalledWith(MESA);
  });
});
