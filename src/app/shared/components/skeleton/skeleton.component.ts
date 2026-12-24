import { Component, computed, input } from '@angular/core';

export type SkeletonVariant = 'rows' | 'cards' | 'products' | 'form' | 'page';

/** Silueta del contenido mientras carga. */
@Component({
  selector: 'app-skeleton',
  host: { class: 'block w-full', role: 'status', 'aria-busy': 'true' },
  template: `
    <span class="sr-only">{{ label() }}</span>
    <div aria-hidden="true">
      @switch (variant()) {
        @case ('rows') {
          <div class="space-y-3">
            @for (i of items(); track i) {
              <div class="flex items-center gap-3 rounded-xl border border-border/50 p-4">
                <div class="skeleton h-10 w-10 shrink-0 rounded-lg"></div>
                <div class="min-w-0 flex-1 space-y-2">
                  <div class="skeleton h-3.5 w-1/2"></div>
                  <div class="skeleton h-3 w-1/3"></div>
                </div>
                <div class="skeleton h-6 w-16 shrink-0 rounded-full"></div>
              </div>
            }
          </div>
        }
        @case ('cards') {
          <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-3">
            @for (i of items(); track i) {
              <div class="pds-card space-y-4 p-4">
                <div class="flex justify-between gap-3">
                  <div class="skeleton h-5 w-1/2"></div>
                  <div class="skeleton h-5 w-16 rounded-full"></div>
                </div>
                <div class="skeleton h-3 w-full"></div>
                <div class="skeleton h-3 w-2/3"></div>
                <div class="skeleton h-8 w-full"></div>
              </div>
            }
          </div>
        }
        @case ('products') {
          <div class="grid grid-cols-2 gap-3 md:grid-cols-3">
            @for (i of items(); track i) {
              <div class="pds-card space-y-3 p-3">
                <div class="skeleton aspect-4/3 w-full"></div>
                <div class="skeleton h-3.5 w-3/4"></div>
                <div class="skeleton h-3.5 w-1/3"></div>
              </div>
            }
          </div>
        }
        @case ('form') {
          <div class="space-y-5">
            @for (i of items(); track i) {
              <div class="space-y-2">
                <div class="skeleton h-3 w-24"></div>
                <div class="skeleton h-10 w-full"></div>
              </div>
            }
          </div>
        }
        @case ('page') {
          <div class="space-y-6 p-4 sm:p-6">
            <div class="flex items-center justify-between gap-4">
              <div class="flex-1 space-y-2">
                <div class="skeleton h-7 w-40"></div>
                <div class="skeleton h-3 w-56 max-w-full"></div>
              </div>
              <div class="skeleton h-9 w-24"></div>
            </div>
            <div class="grid grid-cols-2 gap-3 lg:grid-cols-4">
              @for (i of [1, 2, 3, 4]; track i) {
                <div class="skeleton h-20 rounded-xl"></div>
              }
            </div>
            <div class="space-y-3">
              @for (i of items(); track i) {
                <div class="skeleton h-16 w-full rounded-xl"></div>
              }
            </div>
          </div>
        }
      }
    </div>
  `,
})
export class SkeletonComponent {
  readonly variant = input<SkeletonVariant>('rows');
  readonly count = input(5);
  /** Texto para lectores de pantalla */
  readonly label = input('Cargando...');

  protected readonly items = computed(() => Array.from({ length: this.count() }, (_, i) => i));
}
