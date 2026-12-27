import { DatePipe } from '@angular/common';
import { Component, inject } from '@angular/core';

import { WebSocketService } from '@shared/services/websocket.service';

/** Franja que se ve mientras falta la conexión con el servidor. */
@Component({
  selector: 'app-connection-banner',
  imports: [DatePipe],
  host: { class: 'block shrink-0 empty:hidden' },
  template: `
    @if (offlineSince(); as since) {
      <div
        role="alert"
        class="flex items-center justify-center gap-2 px-4 py-2 bg-status-pending text-status-text-pending text-sm font-semibold"
      >
        <span class="fa-solid fa-plug-circle-xmark shrink-0" aria-hidden="true"></span>
        <span>
          Sin conexión desde las {{ since | date: 'HH:mm' : '-0500' }}. Los datos pueden estar
          desactualizados.
        </span>
      </div>
    }
  `,
})
export class ConnectionBannerComponent {
  protected readonly offlineSince = inject(WebSocketService).offlineSince;
}
