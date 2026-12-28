import { Component, computed, inject, model, output, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { form, FormField, FormValueControl, submit } from '@angular/forms/signals';
import { firstValueFrom } from 'rxjs';

import { Client } from '@clients/interfaces/client.interface';
import { ClientService } from '@clients/service/client.service';
import { ClientMapper } from '@clients/mapper/client.mapper';
import { FieldErrorComponent } from '@shared/components/field-error/field-error.component';
import { notBlank } from '@shared/utils/form-rules.utils';
import { serverError } from '@shared/utils/http-error.utils';
import { debouncedSignal, valueOr } from '@shared/utils/resource.utils';

export type CustomerOption = Pick<Client, 'id' | 'name'> & Partial<Pick<Client, 'lastname'>>;

const MIN_LENGTH = 2;
const EMPTY_CUSTOMER = { name: '', lastname: '', phone: '', documentNumber: '' };

/** Campo de formulario para buscar un cliente por nombre o crearlo en el momento. */
@Component({
  selector: 'app-customer-search',
  imports: [FormField, FieldErrorComponent],
  host: { class: 'block' },
  templateUrl: './customer-search.component.html',
})
export class CustomerSearchComponent implements FormValueControl<CustomerOption | null> {
  private readonly clientService = inject(ClientService);

  readonly value = model<CustomerOption | null>(null);
  readonly touch = output<void>();

  protected readonly query = signal('');
  private readonly customerName = computed(() => this.query().trim());
  /** Un número busca por documento o teléfono, pero no sirve como nombre. */
  protected readonly canCreate = computed(() => /\p{L}/u.test(this.customerName()));
  private readonly term = debouncedSignal(this.customerName, 300);

  protected readonly results = rxResource({
    params: () => (this.term().length >= MIN_LENGTH ? this.term() : undefined),
    stream: ({ params }) => this.clientService.findMatching(params),
  });
  protected readonly customers = computed(() => valueOr<Client[]>(this.results, []));

  protected readonly isOpen = computed(
    () => this.customerName().length >= MIN_LENGTH && this.term().length >= MIN_LENGTH,
  );

  /** Alta en el momento: sin consultar el documento, que se paga; se pide al cobrar. */
  protected readonly creating = signal(false);
  protected readonly newCustomer = form(
    signal(EMPTY_CUSTOMER),
    (path) => notBlank(path.name, 'El nombre es requerido'),
    { submission: { action: () => this.save() } },
  );

  protected onQuery(event: Event) {
    this.query.set((event.target as HTMLInputElement).value);
  }

  protected select(customer: CustomerOption | null) {
    this.value.set(customer);
    this.query.set('');
  }

  protected startCreating() {
    this.newCustomer().reset({ ...EMPTY_CUSTOMER, name: this.customerName() });
    this.creating.set(true);
  }

  /** Va dentro de otro formulario: Enter crea al cliente sin enviar el de afuera. */
  protected create(event?: Event) {
    event?.preventDefault();
    return submit(this.newCustomer);
  }

  private async save() {
    const { name, lastname, phone, documentNumber } = this.newCustomer().value();
    try {
      const customer = await firstValueFrom(
        this.clientService.quickCreate(name.trim(), {
          lastname: lastname.trim(),
          phone: ClientMapper.toPhone(phone),
          documentNumber: documentNumber.trim(),
        }),
      );
      this.creating.set(false);
      this.select(customer);
      return null;
    } catch (error) {
      return serverError(error, 'Error al crear el cliente.');
    }
  }
}
