import { Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { firstValueFrom } from 'rxjs';

import { ListStateComponent } from '@shared/components/list-state/list-state.component';
import { PageHeaderComponent } from '@shared/components/page-header/page-header.component';
import { PaginationComponent } from '@shared/components/pagination/pagination.component';
import { PaginationService } from '@shared/components/pagination/pagination.service';
import { errorMessage } from '@shared/utils/http-error.utils';
import { debouncedSignal, isFirstLoad, valueOr } from '@shared/utils/resource.utils';
import { ClientFormModalComponent } from '../../components/client-form-modal/client-form-modal.component';
import { Client, RESTClient } from '../../interfaces/client.interface';
import { ClientMapper } from '../../mapper/client.mapper';
import { ClientService } from '../../service/client.service';

@Component({
  selector: 'app-clients-page',
  imports: [PaginationComponent, ListStateComponent, PageHeaderComponent, ClientFormModalComponent],
  templateUrl: './clients-page.component.html',
  providers: [PaginationService],
})
export class ClientsPageComponent {
  private readonly clientService = inject(ClientService);
  protected readonly paginationService = inject(PaginationService);

  protected readonly query = signal('');
  private readonly searchTerm = debouncedSignal(this.query, 400);

  protected readonly clientsResource = rxResource({
    params: () => {
      const search = this.searchTerm().trim();
      return search.length >= 2
        ? { search }
        : { search: null, page: this.paginationService.currentPage() };
    },
    stream: ({ params }) =>
      params.search
        ? this.clientService.search(params.search)
        : this.clientService.fetchClientsPage({ page: params.page }),
  });

  private readonly page = computed(() => valueOr<RESTClient | null>(this.clientsResource, null));
  protected readonly clients = computed(() => this.page()?.content ?? []);
  protected readonly totalPages = computed(() => this.page()?.totalPages ?? 1);

  protected readonly isLoading = computed(() => isFirstLoad(this.clientsResource));
  protected readonly loadError = computed(() => {
    const error = this.clientsResource.error();
    return error ? errorMessage(error, 'Error al cargar los clientes.') : null;
  });
  protected readonly isEmpty = computed(
    () => !this.isLoading() && !this.loadError() && this.clients().length === 0,
  );

  protected readonly showFormModal = signal(false);
  protected readonly selectedClient = signal<Client | null>(null);

  protected readonly clientToDelete = signal<Client | null>(null);
  protected readonly deleteError = linkedSignal<Client | null, string | null>({
    source: this.clientToDelete,
    computation: () => null,
  });
  protected readonly isDeleting = signal(false);

  protected readonly getFullName = ClientMapper.getFullName;
  protected readonly getDocumentLabel = ClientMapper.getDocumentLabel;

  protected onSearch(event: Event) {
    this.query.set((event.target as HTMLInputElement).value);
    if (this.paginationService.currentPage() !== 1) this.paginationService.resetPage();
  }

  protected openCreate() {
    this.selectedClient.set(null);
    this.showFormModal.set(true);
  }

  protected openEdit(client: Client) {
    this.selectedClient.set(client);
    this.showFormModal.set(true);
  }

  protected onFormSaved() {
    this.showFormModal.set(false);
    this.clientsResource.reload();
  }

  protected openDeleteConfirm(client: Client) {
    this.clientToDelete.set(client);
  }

  protected async confirmDelete() {
    const client = this.clientToDelete();
    if (!client || this.isDeleting()) return;

    this.isDeleting.set(true);
    this.deleteError.set(null);
    try {
      await firstValueFrom(this.clientService.deleteClient(client.id));
      this.clientToDelete.set(null);
      // Era el único de la página: quedarse mostraría una lista vacía
      if (this.clients().length === 1) this.paginationService.resetPage();
      this.clientsResource.reload();
    } catch (error) {
      this.deleteError.set(errorMessage(error, 'Error al eliminar el cliente.'));
    } finally {
      this.isDeleting.set(false);
    }
  }
}
