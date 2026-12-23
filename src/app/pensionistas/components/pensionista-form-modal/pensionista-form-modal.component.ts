import { Component, computed, effect, inject, input, output, signal, ChangeDetectionStrategy } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { PensionistaService } from '@pensionistas/services/pensionista.service';
import { ClientService } from '@clients/service/client.service';
import { Pensionista, CreatePensionistaRequest } from '@pensionistas/interfaces/pensionista.interface';
import { Client } from '@clients/interfaces/client.interface';

@Component({
  selector: 'app-pensionista-form-modal',
  standalone: true,
  imports: [DecimalPipe],
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './pensionista-form-modal.component.html',
})
export class PensionistaFormModalComponent {
  private service       = inject(PensionistaService);
  private clientService = inject(ClientService);

  show       = input<boolean>(false);
  editTarget = input<Pensionista | null>(null);

  confirmed = output<void>();
  cancelled = output<void>();

  selectedCustomer     = signal<Client | null>(null);
  customerQuery        = signal('');
  customerResults      = signal<Client[]>([]);
  customerDropdownOpen = signal(false);
  private debounce: ReturnType<typeof setTimeout> | null = null;

  form = signal<Omit<CreatePensionistaRequest, 'customerId'>>({
    planCredits: 30, planPricePerMeal: 9, notes: '',
  });

  saving    = signal(false);
  saveError = signal<string | null>(null);

  planTotal = computed(() => (this.form().planCredits ?? 0) * (this.form().planPricePerMeal ?? 0));

  constructor() {
    effect(() => {
      if (!this.show()) return;
      const target = this.editTarget();
      if (target) {
        this.selectedCustomer.set({ id: target.customerId, name: target.name } as unknown as Client);
        this.form.set({ planCredits: target.planCredits, planPricePerMeal: target.planPricePerMeal, notes: target.notes ?? '' });
      } else {
        this.selectedCustomer.set(null);
        this.form.set({ planCredits: 30, planPricePerMeal: 9, notes: '' });
      }
      this.customerQuery.set('');
      this.customerResults.set([]);
      this.customerDropdownOpen.set(false);
      this.saveError.set(null);
    });
  }

  patchForm(partial: Partial<Omit<CreatePensionistaRequest, 'customerId'>>) {
    this.form.update(f => ({ ...f, ...partial }));
  }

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

  save() {
    const customer = this.selectedCustomer();
    if (!customer) return;
    this.saving.set(true);
    this.saveError.set(null);
    const dto: CreatePensionistaRequest = { ...this.form(), customerId: customer.id };
    const target = this.editTarget();
    const req = target ? this.service.update(target.id, dto) : this.service.create(dto);
    req.subscribe({
      next: () => { this.saving.set(false); this.confirmed.emit(); },
      error: err => { this.saveError.set(err?.error?.message ?? 'Error al guardar'); this.saving.set(false); },
    });
  }
}
