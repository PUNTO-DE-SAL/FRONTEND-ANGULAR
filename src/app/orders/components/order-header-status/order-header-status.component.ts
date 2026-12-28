import { Component, computed, model } from '@angular/core';
import { CloseOnSelectDirective } from '@shared/directives/close-on-select.directive';
import { OrderStatus } from '@src/app/orders/interfaces/order.interface';
import { SearchInputComponent } from '@src/app/tables/components/search-input/search-input.component';

interface StatusFilter {
  status: OrderStatus | null;
  label: string;
  colorClass: string;
  icon?: string;
}

@Component({
  selector: 'app-order-header-status',
  imports: [CloseOnSelectDirective, SearchInputComponent],
  templateUrl: './order-header-status.component.html',
})
export class OrderStatusComponent {
  readonly selectedStatus = model<OrderStatus | null>(null);
  readonly tableNumber = model<number | null>(null);

  protected readonly selectedFilterLabel = computed(
    () => this.statusFilters.find(({ status }) => status === this.selectedStatus())?.label ?? 'Todos',
  );

  protected readonly statusFilters: StatusFilter[] = [
    {
      status: null,
      label: 'Todos',
      colorClass: 'text-text-primary',
      icon: 'fa-solid fa-list',
    },
    {
      status: OrderStatus.PENDING,
      label: 'Pendiente',
      colorClass: 'text-status-pending',
    },
    {
      status: OrderStatus.PREPARING,
      label: 'Preparando',
      colorClass: 'text-status-preparing',
    },
    {
      status: OrderStatus.READY,
      label: 'Listo',
      colorClass: 'text-status-ready',
    },
    {
      status: OrderStatus.DELIVERED,
      label: 'Por cobrar',
      colorClass: 'text-status-delivered',
    },
    {
      status: OrderStatus.PAID,
      label: 'Pagado',
      colorClass: 'text-status-paid',
    },
    {
      status: OrderStatus.CANCELLED,
      label: 'Cancelado',
      colorClass: 'text-status-cancelled',
    },
  ];
}
