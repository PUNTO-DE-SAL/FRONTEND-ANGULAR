import { Component, computed, inject, linkedSignal, model, output, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { FormValueControl } from '@angular/forms/signals';
import { firstValueFrom } from 'rxjs';

import { Client } from '@clients/interfaces/client.interface';
import { ClientService } from '@clients/service/client.service';
import { errorMessage } from '@shared/utils/http-error.utils';
import { debouncedSignal, valueOr } from '@shared/utils/resource.utils';

export type CustomerOption = Pick<Client, 'id' | 'name'>;

const MIN_LENGTH = 2;

/** Campo de formulario para buscar un cliente por nombre o crearlo en el momento. */
@Component({
  selector: 'app-customer-search',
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

  protected readonly creating = signal(false);
  protected readonly createError = linkedSignal<string, string | null>({
    source: this.query,
    computation: () => null,
  });

  protected onQuery(event: Event) {
    this.query.set((event.target as HTMLInputElement).value);
  }

  protected select(customer: CustomerOption | null) {
    this.value.set(customer);
    this.query.set('');
  }

  protected async create() {
    if (this.creating() || !this.canCreate()) return;
    this.creating.set(true);
    try {
      this.select(await firstValueFrom(this.clientService.quickCreate(this.customerName())));
    } catch (error) {
      this.createError.set(errorMessage(error, 'Error al crear el cliente.'));
    } finally {
      this.creating.set(false);
    }
  }
}
