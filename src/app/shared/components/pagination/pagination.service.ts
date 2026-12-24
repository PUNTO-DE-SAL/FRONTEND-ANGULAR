import { inject, Service } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { map } from 'rxjs';

/** Página actual de la lista, guardada en `?page=` de la URL. */
@Service()
export class PaginationService {
  private readonly activatedRoute = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly currentPage = toSignal(
    this.activatedRoute.queryParamMap.pipe(map((params) => Number(params.get('page')) || 1)),
    { initialValue: 1 },
  );

  /** Vuelve a la primera página; se usa al cambiar un filtro. */
  resetPage() {
    if (this.currentPage() === 1) return;
    this.router.navigate([], {
      relativeTo: this.activatedRoute,
      queryParams: { page: 1 },
      queryParamsHandling: 'merge',
    });
  }
}
