import { Component, provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, withDisabledInitialNavigation } from '@angular/router';

import { NavigationProgressService } from './navigation-progress.service';

@Component({ template: '' })
class PageComponent {}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

describe('NavigationProgressService', () => {
  let router: Router;
  let pending: () => boolean;
  let finishDownload: () => void;

  beforeEach(async () => {
    const download = new Promise<typeof PageComponent>((resolve) => {
      finishDownload = () => resolve(PageComponent);
    });
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        provideRouter(
          [
            { path: 'orders', component: PageComponent },
            {
              path: 'list',
              component: PageComponent,
              runGuardsAndResolvers: 'always',
              canActivate: [() => wait(200).then(() => true)],
            },
            { path: 'slow', loadComponent: () => download },
            {
              path: 'forbidden',
              component: PageComponent,
              canActivate: [() => wait(200).then(() => false)],
            },
          ],
          withDisabledInitialNavigation(),
        ),
      ],
    });
    router = TestBed.inject(Router);
    pending = TestBed.inject(NavigationProgressService).pending;
    await router.navigateByUrl('/orders');
  });

  it('avisa mientras se descarga la página y termina al abrirla', async () => {
    const navigation = router.navigateByUrl('/slow');
    await wait(180);
    expect(pending()).toBe(true);

    finishDownload();
    await navigation;
    expect(pending()).toBe(false);
  });

  it('no parpadea si la página abre enseguida', async () => {
    const navigation = router.navigateByUrl('/slow');
    finishDownload();
    await navigation;
    await wait(180);
    expect(pending()).toBe(false);
  });

  it('no avisa al paginar', async () => {
    await router.navigateByUrl('/list');
    const navigation = router.navigateByUrl('/list?page=2');
    await wait(180);
    expect(pending()).toBe(false);
    await navigation;
  });

  it('termina si un guard cancela la navegación', async () => {
    const navigation = router.navigateByUrl('/forbidden');
    await wait(180);
    expect(pending()).toBe(true);

    expect(await navigation).toBe(false);
    expect(pending()).toBe(false);
  });
});
