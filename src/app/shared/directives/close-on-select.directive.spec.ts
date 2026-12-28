import { Component, provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { CloseOnSelectDirective } from './close-on-select.directive';

@Component({
  imports: [CloseOnSelectDirective],
  template: `
    <ul tabindex="-1" appCloseOnSelect>
      <li><a>Entradas</a></li>
    </ul>
  `,
})
class HostComponent {}

describe('CloseOnSelectDirective', () => {
  const setup = async () => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
    const fixture = TestBed.createComponent(HostComponent);
    await fixture.whenStable();
    document.body.append(fixture.nativeElement);
    const list: HTMLElement = fixture.nativeElement.querySelector('ul');
    list.focus();
    expect(document.activeElement).toBe(list);
    return list;
  };

  it('al elegir una opción suelta el foco, que es lo que mantiene abierto el desplegable', async () => {
    const list = await setup();
    list.querySelector('a')!.click();
    expect(document.activeElement).toBe(document.body);
  });

  it('tocar el borde de la lista, sin elegir nada, no lo cierra', async () => {
    const list = await setup();
    list.click();
    expect(document.activeElement).toBe(list);
  });
});
