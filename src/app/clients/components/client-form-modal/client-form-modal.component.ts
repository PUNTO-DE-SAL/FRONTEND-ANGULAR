import { Component, computed, input, output } from '@angular/core';

import { Client } from '../../interfaces/client.interface';
import { ClientMapper } from '../../mapper/client.mapper';
import { ClientFormInlineComponent } from '../client-form-inline/client-form-inline.component';

@Component({
  selector: 'app-client-form-modal',
  imports: [ClientFormInlineComponent],
  templateUrl: './client-form-modal.component.html',
})
export class ClientFormModalComponent {
  readonly client = input<Client | null>(null);

  readonly saved = output<void>();
  readonly cancel = output<void>();

  protected readonly consulted = computed(() => {
    const client = this.client();
    return client?.documentVerified ? client.documentNumber : null;
  });
  protected readonly initialData = computed(() => {
    const client = this.client();
    return client ? ClientMapper.toCreateRequest(client) : null;
  });
}
