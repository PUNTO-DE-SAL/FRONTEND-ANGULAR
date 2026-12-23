import { Component, input, output } from '@angular/core';

import { UUID } from '../../interfaces/order.interface';

@Component({
  selector: 'app-confirm-modify-modal',
  templateUrl: './confirm-modify-modal.component.html',
})
export class ConfirmModifyModalComponent {
  readonly isOpen = input(false);
  readonly orderId = input.required<UUID>();

  readonly confirm = output<void>();
  readonly cancel = output<void>();
}
