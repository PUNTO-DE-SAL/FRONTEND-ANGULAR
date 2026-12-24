import { Component, computed, input, model, output, signal } from '@angular/core';

import { MenuDiarioModalComponent } from '@menu/components/menu-diario-modal/menu-diario-modal.component';
import { ContentOrder, OrderStatus } from '@orders/interfaces/order.interface';
import { ChangeStatusProductComponent } from '@products/components/change-status-product/change-status-product.component';
import { PaginationComponent } from '@shared/components/pagination/pagination.component';
import { SearchInputComponent } from '@src/app/tables/components/search-input/search-input.component';

@Component({
  selector: 'app-kitchen-nav',
  imports: [
    PaginationComponent,
    ChangeStatusProductComponent,
    MenuDiarioModalComponent,
    SearchInputComponent,
  ],
  templateUrl: './kitchen-nav.component.html',
})
export class KitchenNavComponent {
  readonly orders = input.required<ContentOrder[]>();
  readonly currentPage = input.required<number>();
  readonly totalPages = input.required<number>();
  readonly isLoading = input(false);

  readonly tableNumber = model<number | null>(null);
  readonly refresh = output<void>();

  protected readonly openModal = signal<'products' | 'menu' | null>(null);

  protected readonly pendingCount = computed(() => this.count(OrderStatus.PENDING));
  protected readonly preparingCount = computed(() => this.count(OrderStatus.PREPARING));
  protected readonly readyCount = computed(() => this.count(OrderStatus.READY));

  private count(status: OrderStatus): number {
    return this.orders().filter(({ orderStatus }) => orderStatus === status).length;
  }
}
