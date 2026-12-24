import { Component, computed, inject, linkedSignal, output, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { firstValueFrom } from 'rxjs';

import { PaginationComponent } from '@shared/components/pagination/pagination.component';
import { errorMessage } from '@shared/utils/http-error.utils';
import { debouncedSignal, valueOr } from '@shared/utils/resource.utils';
import { Client, CreateClientRequest, RESTClient } from '../../interfaces/client.interface';
import { ClientService } from '../../service/client.service';
import { ClientFormInlineComponent } from '../client-form-inline/client-form-inline.component';
import { ClientListComponent } from '../client-list/client-list.component';
import { SkeletonComponent } from '@shared/components/skeleton/skeleton.component';

/** Solo un DNI o un RUC completo se puede consultar para registrar al cliente. */
const isDocument = (text: string) => /^(\d{8}|\d{11})$/.test(text);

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
  protected readonly isLookingUp = signal(false);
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

  open() {
    this.query.set('');
    this.selectedClient.set(null);
    this.createInitialData.set(null);
    this.lookupError.set(null);
    this.isOpen.set(true);
  }

  protected close() {
    this.isOpen.set(false);
    this.cancel.emit();
  }

  protected onSearch(event: Event) {
    this.query.set((event.target as HTMLInputElement).value);
  }

  protected async startClientCreation() {
    this.isLookingUp.set(true);
    this.lookupError.set(null);
    try {
      this.createInitialData.set(
        await firstValueFrom(this.clientService.lookupDocument(this.query().trim())),
      );
    } catch (error) {
      this.lookupError.set(errorMessage(error, 'Error al consultar el documento. Intenta nuevamente.'));
    } finally {
      this.isLookingUp.set(false);
    }
  }

  protected onClientCreated(client: Client) {
    this.selectedClient.set(client);
    this.createInitialData.set(null);
    this.clientsResource.reload();
  }

  protected onConfirm() {
    const client = this.selectedClient();
    if (!client) return;
    this.clientSelected.emit(client);
    this.close();
  }
}
