import { Component, inject, input, output } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';

@Component({
  selector: 'app-pagination',
  host: { class: 'block' },
  imports: [],
  templateUrl: './pagination.component.html',
})
export class PaginationComponent {
  private router = inject(Router);
  private activatedRoute = inject(ActivatedRoute);

  pages = input.required<number>();
  currentPage = input.required<number>();

  /** Si es false, solo emite `pageChange` y no toca la URL (listas dentro de un modal). */
  syncUrl = input(true);

  pageChange = output<number>();

  onPageChange(page: number) {
    if (page < 1 || page > this.pages() || page === this.currentPage()) {
      return;
    }

    this.pageChange.emit(page);
    if (!this.syncUrl()) return;

    this.router.navigate([], {
      relativeTo: this.activatedRoute,
      queryParams: { page: page },
      queryParamsHandling: 'merge',
    });
  }

  nextPage() {
    const next = this.currentPage() + 1;
    if (next <= this.pages()) {
      this.onPageChange(next);
    }
  }

  previousPage() {
    const prev = this.currentPage() - 1;
    if (prev >= 1) {
      this.onPageChange(prev);
    }
  }
}
