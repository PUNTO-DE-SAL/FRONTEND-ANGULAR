import { Directive } from '@angular/core';

/**
 * Cierra el desplegable al elegir una opción. Va en la lista `dropdown-content` de daisyUI,
 * que se queda abierta mientras el foco siga dentro.
 */
@Directive({
  selector: '[appCloseOnSelect]',
  host: { '(click)': 'close($event)' },
})
export class CloseOnSelectDirective {
  protected close({ target }: Event) {
    const isOption = target instanceof Element && target.closest('li a');
    if (isOption && document.activeElement instanceof HTMLElement) document.activeElement.blur();
  }
}
