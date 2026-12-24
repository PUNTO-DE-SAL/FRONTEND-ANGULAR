import { Component, input, output } from '@angular/core';
import { SkeletonComponent, SkeletonVariant } from '@shared/components/skeleton/skeleton.component';

@Component({
  selector: 'app-list-state',
  imports: [SkeletonComponent],
  templateUrl: './list-state.component.html',
})
export class ListStateComponent {
  loading  = input<boolean>(false);
  error    = input<string | null>(null);
  empty    = input<boolean>(false);

  /** Icono FontAwesome para el estado vacío (sin el prefijo fa-solid fa-) */
  emptyIcon    = input<string>('inbox');
  emptyTitle   = input<string>('Sin resultados');
  emptyMessage = input<string>('');

  /** Forma del contenido que se está cargando */
  skeleton = input<SkeletonVariant>('rows');
  loadingMessage = input<string>('Cargando...');

  /** El usuario pide volver a cargar tras un error */
  retry = output<void>();
}
