import { Component, inject, ChangeDetectionStrategy } from '@angular/core';
import { WebSocketService } from '@shared/services/websocket.service';

@Component({
  selector: 'app-websocket-status',
  imports: [],
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './websocket-status.component.html',
})
export class WebsocketStatusComponent {
  private wsService = inject(WebSocketService);
}
