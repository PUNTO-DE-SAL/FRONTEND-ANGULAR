import { Component, computed, inject } from '@angular/core';
import { Router, RouterOutlet } from '@angular/router';
import { NavigationProgressService } from '@shared/services/navigation-progress.service';
import { ThemeService } from '@shared/services/theme.service';
import { SkeletonComponent } from '@shared/components/skeleton/skeleton.component';

@Component({
  selector: 'app-root',
  imports: [SkeletonComponent, RouterOutlet],
  templateUrl: './app.html',
})
export class App {
  // ThemeService se inicializa aquí para aplicar data-theme antes del primer render
  private _theme = inject(ThemeService);
  private readonly router = inject(Router);
  private readonly pending = inject(NavigationProgressService).pending;

  /** Primera apertura: aún no existe el layout que muestra el skeleton de cada página */
  protected readonly starting = computed(() => this.pending() && !this.router.navigated);
}
