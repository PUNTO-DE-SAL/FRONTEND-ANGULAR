import { Component, input, output } from '@angular/core';

import { UUID } from '../../interfaces/order.interface';

@Component({
  selector: 'app-confirm-status-modal',
  templateUrl: './confirm-status-modal.component.html',
})
export class ConfirmStatusModalComponent {
  readonly isOpen = input(false);
  readonly orderId = input.required<UUID>();
  readonly confirmText = input('Cambiar Estado');

  readonly confirm = output<void>();
  readonly cancel = output<void>();
}
