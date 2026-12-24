import { Component, computed, inject, input, linkedSignal, output, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { applyEach, form, FormField, FormRoot, validate } from '@angular/forms/signals';

import { FieldErrorComponent } from '@shared/components/field-error/field-error.component';
import { LoadErrorComponent } from '@shared/components/load-error/load-error.component';
import { valueOr } from '@shared/utils/resource.utils';
import { RecipeItem, roundRecipe } from '../../forms/product.form';
import {
  InventoryItem,
  InventoryType,
  PaginatedInventoryResponse,
  UnitOfMeasure,
} from '../../interfaces/inventory.interface';
import { InventoryService } from '../../services/inventory.service';
import { matchesSearch } from '@shared/utils/search.utils';

const PAGE_SIZE = 5;
const SEARCH_LIMIT = 500;

function quantityError(quantity: number | null, unit: UnitOfMeasure | undefined) {
  if (quantity === null || quantity <= 0) {
    return { kind: 'quantity', message: 'La cantidad debe ser mayor a 0' };
  }
  return unit === UnitOfMeasure.UNIDAD && !Number.isInteger(quantity)
    ? { kind: 'integer', message: 'Las unidades solo aceptan números enteros' }
    : null;
}

@Component({
  selector: 'app-recipe-modal',
  imports: [FormField, FormRoot, FieldErrorComponent, LoadErrorComponent],
  templateUrl: './recipe-modal.component.html',
})
export class RecipeModalComponent {
  private readonly inventoryService = inject(InventoryService);

  readonly initialItems = input<RecipeItem[]>([]);
  readonly close = output<void>();
  readonly addRecipe = output<RecipeItem[]>();

  // Ingredientes disponibles, por páginas
  protected readonly currentPage = signal(1);
  protected readonly ingredientsResource = rxResource({
    params: () => this.currentPage(),
    stream: ({ params: page }) =>
      this.inventoryService.findAll({ page, limit: PAGE_SIZE }, InventoryType.INGREDIENT),
  });
  /** Mientras llega la página siguiente se mantiene la anterior en pantalla. */
  private readonly ingredientsPage = linkedSignal<
    PaginatedInventoryResponse | null,
    PaginatedInventoryResponse | null
  >({
    source: () => valueOr<PaginatedInventoryResponse | null>(this.ingredientsResource, null),
    computation: (page, previous) => page ?? previous?.value ?? null,
  });
  protected readonly inventoryItems = computed(() => this.ingredientsPage()?.content ?? []);
  protected readonly totalPages = computed(() => this.ingredientsPage()?.totalPages ?? 1);

  // Búsqueda local sobre los ingredientes, que se piden la primera vez que se busca
  protected readonly searchTerm = signal('');
  private readonly hasSearched = linkedSignal<string, boolean>({
    source: this.searchTerm,
    computation: (term, previous) => (previous?.value ?? false) || term.trim() !== '',
  });
  protected readonly searchResource = rxResource({
    params: () => this.hasSearched() || undefined,
    stream: () =>
      this.inventoryService.findAll({ page: 1, limit: SEARCH_LIMIT }, InventoryType.INGREDIENT),
  });
  protected readonly searchResults = computed(() => {
    const term = this.searchTerm().trim();
    if (!term) return [];
    return (
      valueOr<PaginatedInventoryResponse | null>(this.searchResource, null)?.content ?? []
    ).filter(({ name }) => matchesSearch(name, term));
  });

  // Ingrediente que se está agregando
  protected readonly currentItem = signal<InventoryItem | null>(null);
  protected readonly itemForm = form(
    linkedSignal<InventoryItem | null, { quantity: number | null }>({
      source: this.currentItem,
      computation: () => ({ quantity: null }),
    }),
    (path) =>
      validate(path.quantity, ({ value }) =>
        quantityError(value(), this.currentItem()?.unitOfMeasure),
      ),
    { submission: { action: async () => this.addItem() } },
  );

  // Receta en edición
  protected readonly selectedItems = linkedSignal(() => this.initialItems());
  protected readonly recipeForm = form(this.selectedItems, (path) =>
    applyEach(path, (item) =>
      validate(item.quantity, ({ value, valueOf }) =>
        quantityError(value(), valueOf(item.unitOfMeasure)),
      ),
    ),
  );

  protected changePage(delta: number) {
    this.currentPage.update((page) => Math.min(Math.max(page + delta, 1), this.totalPages()));
  }

  protected onSearch(event: Event) {
    this.searchTerm.set((event.target as HTMLInputElement).value);
  }

  protected selectItem(item: InventoryItem) {
    this.currentItem.set(item);
    this.itemForm().reset();
  }

  protected step(unit: UnitOfMeasure): number {
    return unit === UnitOfMeasure.UNIDAD ? 1 : 0.1;
  }

  protected removeItem(index: number) {
    this.selectedItems.update((items) => items.filter((_, i) => i !== index));
  }

  protected confirm() {
    if (this.recipeForm().invalid()) {
      this.recipeForm().markAsTouched();
      return;
    }
    this.addRecipe.emit(
      this.selectedItems().map((item) => ({ ...item, quantity: roundRecipe(item.quantity) })),
    );
    this.close.emit();
  }

  private addItem() {
    const item = this.currentItem();
    const quantity = roundRecipe(this.itemForm.quantity().value() ?? 0);
    if (!item || quantity <= 0) return;

    this.selectedItems.update((items) =>
      items.some(({ inventoryId }) => inventoryId === item.id)
        ? items.map((current) =>
            current.inventoryId === item.id
              ? { ...current, quantity: roundRecipe(current.quantity + quantity) }
              : current,
          )
        : [
            ...items,
            { inventoryId: item.id, name: item.name, quantity, unitOfMeasure: item.unitOfMeasure },
          ],
    );
    this.currentItem.set(null);
    this.searchTerm.set('');
  }
}
