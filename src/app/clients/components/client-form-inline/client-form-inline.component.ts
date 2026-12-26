import { Component, computed, inject, input, linkedSignal, output, signal } from '@angular/core';
import { form, FormField, FormRoot, validate } from '@angular/forms/signals';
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
  /** Documento que ya se consultó, para no repetir la consulta. */
  readonly consulted = input<string | null>(null);
  /** En pagos, un DNI o RUC solo se acepta si se consultó. */
  readonly requireLookup = input(false);

  readonly saved = output<Client>();
  readonly cancel = output<void>();

  protected readonly isEditMode = computed(() => this.editClientId() !== undefined);

  protected readonly clientForm = form(
    linkedSignal<CreateClientRequest>(() => ({ ...EMPTY_FORM, ...this.initialData() })),
    (path) => {
      notBlank(path.name, 'El nombre es requerido');
      validate(path.documentNumber, ({ value }) =>
        this.requireLookup() && value().trim() && value().trim() !== this.consultedDocument()
          ? { kind: 'lookup', message: 'Consulta el documento, o bórralo para usar solo el nombre' }
          : null,
      );
    },
    { submission: { action: () => this.save() } },
  );

  protected readonly isLookingUp = signal(false);
  protected readonly lookupError = signal<string | null>(null);
  private readonly consultedDocument = linkedSignal(() => this.consulted());
  protected readonly document = computed(() => this.clientForm.documentNumber().value().trim());
  protected readonly isConsulted = computed(
    () => !!this.document() && this.document() === this.consultedDocument(),
  );

  protected async lookupDocument() {
    const { value } = this.clientForm();
    const document = this.document();
    this.isLookingUp.set(true);
    this.lookupError.set(null);

    try {
      const found = await firstValueFrom(
        this.clientService.lookupNewDocument(document, this.editClientId()),
      );
      // Lo que la consulta no trae (contacto, a veces la dirección) se conserva
      value.update((current) => ({
        name: found.name || current.name,
        lastname: found.lastname || current.lastname,
        documentNumber: document,
        phone: current.phone,
        email: current.email,
        department: found.department || current.department,
        province: found.province || current.province,
        district: found.district || current.district,
        completeAddress: found.completeAddress || current.completeAddress,
      }));
      this.consultedDocument.set(document);
    } catch (error) {
      this.lookupError.set(errorMessage(error, 'No se pudo consultar el documento. Revisa que el número sea correcto.'));
    } finally {
      this.isLookingUp.set(false);
    }
  }

  private async save() {
    const value = this.clientForm().value();
    const phone = value.phone.trim();
    const data = { ...value, phone: !phone || phone.startsWith('+51') ? phone : `+51${phone}` };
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
