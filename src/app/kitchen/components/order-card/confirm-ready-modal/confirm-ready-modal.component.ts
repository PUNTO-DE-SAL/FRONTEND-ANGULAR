import { Component, input, output } from '@angular/core';

@Component({
  selector: 'app-confirm-ready-modal',
  imports: [],
  templateUrl: './confirm-ready-modal.component.html',
})
export class ConfirmReadyModalComponent {
  isOpen = input.required<boolean>();
  heading = input('Confirmar pedido listo');
  question = input('¿Está seguro que desea marcar este pedido como listo?');
  detail = input('Todos los platos quedarán como preparados y se avisará para llevarlos a la mesa.');

  confirm = output<void>();
  cancel = output<void>();

  onConfirm() {
    this.confirm.emit();
  }

  onCancel() {
    this.cancel.emit();
  }
}
