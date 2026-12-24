import { Component, computed, inject, linkedSignal, output, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { firstValueFrom } from 'rxjs';

import { PaginationComponent } from '@shared/components/pagination/pagination.component';
import { errorMessage } from '@shared/utils/http-error.utils';
import { debouncedSignal, valueOr } from '@shared/utils/resource.utils';
import { Client, CreateClientRequest, RESTClient } from '../../interfaces/client.interface';
import { ClientMapper } from '../../mapper/client.mapper';
import { ClientService } from '../../service/client.service';
import { ClientFormInlineComponent } from '../client-form-inline/client-form-inline.component';
import { ClientListComponent } from '../client-list/client-list.component';
import { SkeletonComponent } from '@shared/components/skeleton/skeleton.component';

/** Solo un DNI o un RUC completo se puede consultar para registrar al cliente. */
const isDocument = (text: string) => /^(\d{8}|\d{11})$/.test(text);

/** Con dos letras ya se puede registrar un cliente solo por su nombre. */
const isName = (text: string) => /\p{L}.*\p{L}/u.test(text);

/**
 * Elige el cliente de un pago o comprobante. Basta con su nombre; si lleva DNI o RUC,
 * tiene que haberse consultado.
 */
@Component({
  selector: 'app-client-selector',
  imports: [SkeletonComponent, PaginationComponent, ClientListComponent, ClientFormInlineComponent],
  templateUrl: './client-selector.component.html',
})
export class ClientSelectorComponent {
  private readonly clientService = inject(ClientService);

  readonly clientSelected = output<Client>();
  readonly cancel = output<void>();

  protected readonly isOpen = signal(false);
  protected readonly query = signal('');
  private readonly searchTerm = debouncedSignal(this.query, 500);
  /** Cada búsqueda empieza en la primera página. */
  protected readonly page = linkedSignal({ source: this.searchTerm, computation: () => 1 });

  protected readonly clientsResource = rxResource({
    // Sin abrir no hay nada que pedir
    params: () =>
      this.isOpen() ? { page: this.page(), search: this.searchTerm().trim() } : undefined,
    stream: ({ params: { page, search } }) =>
      search.length >= 3
        ? this.clientService.search(search)
        : this.clientService.fetchClientsPage({ page }),
  });

  private readonly result = computed(() => valueOr<RESTClient | null>(this.clientsResource, null));
  protected readonly clients = computed(() => this.result()?.content ?? []);
  protected readonly totalPages = computed(() => this.result()?.totalPages ?? 1);

  protected readonly selectedClient = signal<Client | null>(null);
  protected readonly createInitialData = signal<CreateClientRequest | null>(null);
  /** Cliente guardado al que se le agrega o consulta el documento */
  protected readonly editing = signal<Client | null>(null);
  protected readonly consulted = signal<string | null>(null);
  protected readonly isLookingUp = signal(false);
  protected readonly creating = signal(false);
  protected readonly lookupError = linkedSignal<string, string | null>({
    source: this.query,
    computation: () => null,
  });

  /** Solo se ofrece crear cuando la búsqueda de ese mismo documento terminó sin resultados. */
  protected readonly canCreate = computed(
    () =>
      isDocument(this.query().trim()) &&
      this.query() === this.searchTerm() &&
      this.clientsResource.hasValue() &&
      !this.clientsResource.isLoading() &&
      this.clients().length === 0,
  );

  protected readonly newName = computed(() => {
    const name = this.query().trim();
    return isName(name) ? name : null;
  });
  protected readonly needsLookup = computed(() => {
    const client = this.selectedClient();
    return !!client && ClientMapper.needsLookup(client);
  });

  /** Con un cliente, abre directamente la consulta de su documento. */
  open(client?: Client) {
    this.query.set('');
    this.selectedClient.set(client ?? null);
    this.closeForm();
    this.lookupError.set(null);
    this.isOpen.set(true);
    if (client) this.editDocument(client);
  }

  protected editDocument(client: Client) {
    this.consulted.set(null);
    this.editing.set(client);
    this.createInitialData.set(ClientMapper.toCreateRequest(client));
  }

  protected closeForm() {
    this.createInitialData.set(null);
    this.editing.set(null);
    this.consulted.set(null);
  }

  protected close() {
    this.isOpen.set(false);
    this.cancel.emit();
  }

  protected onSearch(event: Event) {
    this.query.set((event.target as HTMLInputElement).value);
  }

  protected async createWithName(name: string) {
    if (this.creating()) return;
    this.creating.set(true);
    this.lookupError.set(null);
    try {
      this.choose(await firstValueFrom(this.clientService.quickCreate(name)));
    } catch (error) {
      this.lookupError.set(errorMessage(error, 'Error al crear el cliente.'));
    } finally {
      this.creating.set(false);
    }
  }

  protected async startClientCreation() {
    this.isLookingUp.set(true);
    this.lookupError.set(null);
    try {
      const document = this.query().trim();
      const found = await firstValueFrom(this.clientService.lookupDocument(document));
      this.consulted.set(document);
      this.createInitialData.set(found);
    } catch (error) {
      this.lookupError.set(errorMessage(error, 'No se pudo consultar el documento. Revisa que el número sea correcto.'));
    } finally {
      this.isLookingUp.set(false);
    }
  }


  protected onConfirm() {
    const client = this.selectedClient();
    if (!client) return;
    if (this.needsLookup()) this.editDocument(client);
    else this.choose(client);
  }

  protected choose(client: Client) {
    this.clientSelected.emit(client);
    this.isOpen.set(false);
    this.closeForm();
  }
}
