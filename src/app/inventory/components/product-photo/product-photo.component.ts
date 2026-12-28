import { Component, computed, effect, input, linkedSignal, model, signal } from '@angular/core';

import { shrinkPhoto } from '@shared/utils/image.utils';

/** Elige la foto del producto; se sube al guardar el formulario. */
@Component({
  selector: 'app-product-photo',
  host: { class: 'block' },
  templateUrl: './product-photo.component.html',
})
export class ProductPhotoComponent {
  /** Foto que ya tiene el producto. */
  readonly currentUrl = input<string>();
  readonly disabled = input(false);
  /** Foto elegida, todavía sin subir. */
  readonly photo = model<Blob | null>(null);

  private readonly selectedUrl = signal<string | null>(null);
  protected readonly imageUrl = computed(() => this.selectedUrl() ?? this.currentUrl());
  /** Un producto sin foto también trae una dirección, que no carga. */
  protected readonly imageFailed = linkedSignal({
    source: this.imageUrl,
    computation: () => false,
  });
  protected readonly isReading = signal(false);
  protected readonly error = signal<string | null>(null);

  constructor() {
    effect((onCleanup) => {
      const photo = this.photo();
      const url = photo && URL.createObjectURL(photo);
      this.selectedUrl.set(url);
      if (url) onCleanup(() => URL.revokeObjectURL(url));
    });
  }

  protected async onFile(input: HTMLInputElement) {
    const file = input.files?.[0];
    // Permite volver a elegir el mismo archivo
    input.value = '';
    if (!file) return;

    this.error.set(null);
    this.isReading.set(true);
    try {
      this.photo.set(await shrinkPhoto(file));
    } catch {
      this.error.set('No se pudo abrir la foto. Usa una imagen PNG, JPG o WEBP');
    } finally {
      this.isReading.set(false);
    }
  }
}
