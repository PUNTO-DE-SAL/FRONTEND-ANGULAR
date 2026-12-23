import { Component, computed, inject, input, linkedSignal, output, signal } from '@angular/core';
import { form, FormField, FormRoot } from '@angular/forms/signals';
import { firstValueFrom } from 'rxjs';

import { FieldErrorComponent } from '@shared/components/field-error/field-error.component';
import { notBlank } from '@shared/utils/form-rules.utils';
import { errorMessage, serverError } from '@shared/utils/http-error.utils';
import { ClientService } from '../../service/client.service';
import { Client, CreateClientRequest } from '../../interfaces/client.interface';

const EMPTY_FORM: CreateClientRequest = {
  name: '', lastname: '', phone: '', documentNumber: '',
  email: '', department: '', province: '', district: '', completeAddress: '',
};

@Component({
  selector: 'app-client-form-inline',
  imports: [FormField, FormRoot, FieldErrorComponent],
  templateUrl: './client-form-inline.component.html',
})
export class ClientFormInlineComponent {
  private readonly clientService = inject(ClientService);

  readonly initialData = input<CreateClientRequest | null>(null);
  readonly editClientId = input<number>();

  readonly saved = output<Client>();
  readonly cancel = output<void>();

  protected readonly isEditMode = computed(() => this.editClientId() !== undefined);

  protected readonly clientForm = form(
    linkedSignal<CreateClientRequest>(() => ({ ...EMPTY_FORM, ...this.initialData() })),
    (path) => {
      notBlank(path.name, 'El nombre es requerido');
      notBlank(path.phone, 'El teléfono es requerido');
      notBlank(path.email, 'El email es requerido');
    },
    { submission: { action: () => this.save() } },
  );

  protected readonly isLookingUp = signal(false);
  protected readonly lookupError = signal<string | null>(null);
  /** El aviso de "datos cargados" también aplica si ya llegaron consultados. */
  protected readonly lookupDone = linkedSignal(() => !!this.initialData()?.name);

  protected async lookupDocument() {
    const { value } = this.clientForm();
    this.isLookingUp.set(true);
    this.lookupError.set(null);

    try {
      const found = await firstValueFrom(
        this.clientService.lookupDocument(value().documentNumber.trim()),
      );
      // La consulta no trae contacto: se conserva lo que ya se escribió
      value.update(({ phone, email }) => ({ ...found, phone, email }));
      this.lookupDone.set(true);
    } catch (error) {
      this.lookupError.set(errorMessage(error, 'Error al consultar el documento. Intenta nuevamente.'));
    } finally {
      this.isLookingUp.set(false);
    }
  }

  protected useGenericContactData() {
    this.clientForm().value.update((current) => ({
      ...current,
      phone: '999000000',
      email: `${current.documentNumber || 'cliente'}@cliente.pe`,
    }));
  }

  private async save() {
    const value = this.clientForm().value();
    const phone = value.phone.trim();
    const data = { ...value, phone: phone.startsWith('+51') ? phone : `+51${phone}` };
    const id = this.editClientId();

    try {
      this.saved.emit(
        await firstValueFrom(
          id === undefined
            ? this.clientService.createClient(data)
            : this.clientService.updateClient(id, data),
        ),
      );
      return null;
    } catch (error) {
      return serverError(error, 'Error al guardar el cliente.');
    }
  }
}
