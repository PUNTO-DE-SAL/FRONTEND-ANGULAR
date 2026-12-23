import { Component, computed, effect, inject, input, output, signal, ChangeDetectionStrategy } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { SeparacionService } from '@separaciones/services/separacion.service';
import { ClientService } from '@clients/service/client.service';
import {
  CreateSeparacionRequest,
  ProductoParaSeparacion,
  SeparacionItemRequest,
} from '@separaciones/interfaces/separacion.interface';
import { Pensionista } from '@pensionistas/interfaces/pensionista.interface';
import { Client } from '@clients/interfaces/client.interface';

interface ItemCart {
  producto: ProductoParaSeparacion;
  quantity: number;
}

type ClienteMode = 'pensionista' | 'libre';

@Component({
  selector: 'app-nueva-separacion-modal',
  standalone: true,
  imports: [DecimalPipe],
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './nueva-separacion-modal.component.html',
})
export class NuevaSeparacionModalComponent {
  private separacionService = inject(SeparacionService);
  private clientService     = inject(ClientService);

  show              = input<boolean>(false);
  pensionistas      = input<Pensionista[]>([]);
  productosParaModal = input<ProductoParaSeparacion[]>([]);
  menuLoading       = input<boolean>(false);
  productsLoading   = input<boolean>(false);

  confirmed = output<void>();
  cancelled = output<void>();

  clienteMode   = signal<ClienteMode>('libre');
  pensionistaId = signal<number | null>(null);

  customerQuery        = signal('');
  customerResults      = signal<Client[]>([]);
  selectedCustomer     = signal<Client | null>(null);
  customerDropdownOpen = signal(false);
  private debounce: ReturnType<typeof setTimeout> | null = null;

  notes     = signal('');
  cart      = signal<ItemCart[]>([]);
  saving    = signal(false);
  saveError = signal<string | null>(null);

  constructor() {
    effect(() => {
      if (!this.show()) return;
      this.clienteMode.set('libre');
      this.pensionistaId.set(null);
      this.customerQuery.set('');
      this.customerResults.set([]);
      this.selectedCustomer.set(null);
      this.customerDropdownOpen.set(false);
      this.notes.set('');
      this.cart.set([]);
      this.saveError.set(null);
    });
  }

  setClienteMode(mode: ClienteMode) { this.clienteMode.set(mode); }
  setPensionistaId(v: string) { this.pensionistaId.set(+v || null); }
  setNotes(v: string) { this.notes.set(v); }

  onQueryChange(value: string) {
    this.customerQuery.set(value);
    this.selectedCustomer.set(null);
    if (this.debounce) clearTimeout(this.debounce);
    const q = value.trim();
    if (q.length < 2) { this.customerResults.set([]); this.customerDropdownOpen.set(false); return; }
    this.debounce = setTimeout(() => {
      this.clientService.searchByName(q).subscribe({
        next: r => { this.customerResults.set(r); this.customerDropdownOpen.set(true); },
      });
    }, 300);
  }

  selectCustomer(c: Client) {
    this.selectedCustomer.set(c);
    this.customerDropdownOpen.set(false);
    this.customerQuery.set('');
  }

  clearCustomer() {
    this.selectedCustomer.set(null);
    this.customerQuery.set('');
    this.customerDropdownOpen.set(false);
  }

  createAndSelect(name: string) {
    this.customerDropdownOpen.set(false);
    this.clientService.quickCreate(name.trim()).subscribe({ next: c => this.selectCustomer(c) });
  }

  setQty(productId: number, qty: number) {
    if (qty <= 0) {
      this.cart.update(c => c.filter(i => i.producto.productId !== productId));
      return;
    }
    const exists = this.cart().find(i => i.producto.productId === productId);
    if (exists) {
      this.cart.update(c => c.map(i => i.producto.productId === productId ? { ...i, quantity: qty } : i));
    } else {
      const producto = this.productosParaModal().find(p => p.productId === productId);
      if (producto) this.cart.update(c => [...c, { producto, quantity: qty }]);
    }
  }

  getQty(productId: number): number {
    return this.cart().find(i => i.producto.productId === productId)?.quantity ?? 0;
  }

  totalEstimado = computed(() => {
    if (this.clienteMode() === 'pensionista' && this.pensionistaId() != null) {
      const p = this.pensionistas().find(p => p.id === this.pensionistaId());
      return p ? p.planPricePerMeal : 0;
    }
    return this.cart().reduce((sum, i) => sum + i.producto.productPrice * i.quantity, 0);
  });

  canSave = computed(() =>
    this.cart().length > 0 &&
    (this.clienteMode() === 'pensionista'
      ? this.pensionistaId() != null
      : this.selectedCustomer() != null)
  );

  save() {
    if (!this.canSave()) return;
    const items: SeparacionItemRequest[] = this.cart().map(i => ({
      productId: i.producto.productId,
      quantity:  i.quantity,
    }));
    const dto: CreateSeparacionRequest = {
      items,
      notes: this.notes() || null,
      ...(this.clienteMode() === 'pensionista'
        ? { pensionistaId: this.pensionistaId() }
        : { customerId: this.selectedCustomer()!.id }),
    };
    this.saving.set(true);
    this.saveError.set(null);
    this.separacionService.create(dto).subscribe({
      next: () => { this.saving.set(false); this.confirmed.emit(); },
      error: err => { this.saveError.set(err?.error?.message ?? 'Error al guardar la separación'); this.saving.set(false); },
    });
  }
}
