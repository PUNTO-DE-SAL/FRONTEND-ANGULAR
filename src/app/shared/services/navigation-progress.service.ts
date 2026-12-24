import { inject, Service } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  NavigationCancel,
  NavigationEnd,
  NavigationError,
  NavigationStart,
  Router,
} from '@angular/router';
import { filter, map, of, switchMap, timer } from 'rxjs';

/** Una página ya descargada abre antes de este tiempo: así el skeleton no parpadea. */
const DELAY_MS = 120;

const pathOf = (url: string) => url.split(/[?#]/)[0];

/** Indica si se está abriendo otra página (guards y descarga del código incluidos). */
@Service()
export class NavigationProgressService {
  private readonly router = inject(Router);

  readonly pending = toSignal(
    this.router.events.pipe(
      filter(
        (event) =>
          event instanceof NavigationStart ||
          event instanceof NavigationEnd ||
          event instanceof NavigationCancel ||
          event instanceof NavigationError,
      ),
      switchMap((event) =>
        event instanceof NavigationStart && this.changesPage(event.url)
          ? timer(DELAY_MS).pipe(map(() => true))
          : of(false),
      ),
    ),
    { initialValue: false },
  );

  /** Paginar o filtrar solo cambia `?page=`: no es otra página. */
  private changesPage(url: string): boolean {
    return !this.router.navigated || pathOf(url) !== pathOf(this.router.url);
  }
}
