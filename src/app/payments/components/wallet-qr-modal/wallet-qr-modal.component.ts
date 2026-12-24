import { Component, computed, inject, output, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { firstValueFrom } from 'rxjs';

import { LoadErrorComponent } from '@shared/components/load-error/load-error.component';
import { errorMessage } from '@shared/utils/http-error.utils';
import { valueOr } from '@shared/utils/resource.utils';
import { DirectWallet, PaymentType, WalletQr } from '../../interfaces/payments.inteface';
import { PaymentsService } from '../../services/payments.service';
import { PAYMENT_TYPE_LABELS } from '../../utils/payment-labels';

const MAX_BYTES = 1024 * 1024;
const FORMATS = ['image/png', 'image/jpeg', 'image/webp'];

/** Carga o reemplaza los QR propios de Yape y de Plin que se muestran al cobrar. */
@Component({
  selector: 'app-wallet-qr-modal',
  imports: [LoadErrorComponent],
  templateUrl: './wallet-qr-modal.component.html',
})
export class WalletQrModalComponent {
  private readonly paymentsService = inject(PaymentsService);

  readonly closed = output<void>();

  protected readonly accept = FORMATS.join(',');
  protected readonly wallets: DirectWallet[] = [PaymentType.YAPE, PaymentType.PLIN];
  protected readonly labels = PAYMENT_TYPE_LABELS;
  protected readonly wallet = signal<DirectWallet>(PaymentType.YAPE);
  protected readonly current = rxResource({
    params: () => this.wallet(),
    stream: ({ params: type }) => this.paymentsService.getWalletQr(type),
  });
  /** Imagen elegida, todavía sin guardar */
  protected readonly selected = signal<string | null>(null);
  protected readonly preview = computed(
    () => this.selected() ?? valueOr<WalletQr>(this.current, { image: null }).image,
  );
  protected readonly isSaving = signal(false);
  protected readonly isSaved = signal(false);
  protected readonly errorMessage = signal('');

  protected selectWallet(type: DirectWallet) {
    this.wallet.set(type);
    this.reset();
  }

  private reset() {
    this.selected.set(null);
    this.isSaved.set(false);
    this.errorMessage.set('');
  }

  protected async onFile(input: HTMLInputElement) {
    const file = input.files?.[0];
    // Permite volver a elegir el mismo archivo
    input.value = '';
    if (!file) return;

    this.reset();
    if (!FORMATS.includes(file.type)) {
      this.errorMessage.set('El QR debe ser una imagen PNG, JPG o WEBP');
      return;
    }
    if (file.size > MAX_BYTES) {
      this.errorMessage.set('La imagen no puede pesar más de 1 MB');
      return;
    }
    try {
      this.selected.set(await readAsDataUrl(file));
    } catch {
      this.errorMessage.set('No se pudo leer la imagen');
    }
  }

  protected async save() {
    const image = this.selected();
    if (!image || this.isSaving()) return;
    this.isSaving.set(true);
    this.errorMessage.set('');
    try {
      const saved = await firstValueFrom(this.paymentsService.saveWalletQr(this.wallet(), image));
      this.current.set(saved);
      this.selected.set(null);
      this.isSaved.set(true);
    } catch (error) {
      this.errorMessage.set(errorMessage(error, 'No se pudo guardar el QR'));
    } finally {
      this.isSaving.set(false);
    }
  }
}

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}
