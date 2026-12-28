import { Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { Router, RouterLink, RouterOutlet } from '@angular/router';

import { InventoryService } from '../../services/inventory.service';
import { ProductService } from '@src/app/products/services/product.service';
import {
  PaginatedInventoryResponse,
  InventoryType,
  INVENTORY_TYPE_LABELS,
  UNIT_OF_MEASURE_SYMBOLS,
  UnifiedInventoryItem,
} from '../../interfaces/inventory.interface';
import { Product, ProductType } from '@src/app/products/interfaces/product.type';
import { errorMessage } from '@shared/utils/http-error.utils';
import { valueOr } from '@shared/utils/resource.utils';
import { ListStateComponent } from '@src/app/shared/components/list-state/list-state.component';
import { PageHeaderComponent } from '@src/app/shared/components/page-header/page-header.component';
import { KpiCardComponent } from '@src/app/shared/components/kpi-card/kpi-card.component';
import { PaginationComponent } from '@src/app/shared/components/pagination/pagination.component';
import { PaginationService } from '@src/app/shared/components/pagination/pagination.service';
import { matchesSearch } from '@shared/utils/search.utils';

type ViewFilter = 'all' | 'products' | 'insumos' | 'low';

const ITEMS_PER_PAGE = 10;

/** Llegó a su stock mínimo o se agotó. Los platos no tienen stock propio. */
const isLow = ({ quantity, minStock }: UnifiedInventoryItem) =>
  quantity != null && minStock != null && quantity <= minStock;

@Component({
  selector: 'app-inventory-page',
  imports: [RouterLink, RouterOutlet, ListStateComponent, PageHeaderComponent, KpiCardComponent, PaginationComponent],
  templateUrl: './inventory-page.component.html',
})
export class InventoryPageComponent {
  private inventoryService  = inject(InventoryService);
  private productService    = inject(ProductService);
  private router            = inject(Router);
  readonly paginationService = inject(PaginationService);

  // Filtros
  searchTerm            = signal('');
  /** Filtro inicial que llega en la dirección, p. ej. `?view=low` desde el dashboard. */
  readonly view         = input<ViewFilter>();
  viewFilter            = linkedSignal<ViewFilter>(() => this.view() ?? 'all');
  productCategoryFilter = signal<number | null>(null);

  // Paginación local (usa PaginationService como fuente de verdad).
  // Se limita a la última página: eliminar un ítem puede dejar vacía la actual.
  currentPage = computed(() =>
    Math.min(this.paginationService.currentPage(), Math.max(this.totalPages(), 1)),
  );

  readonly viewTabs: { value: ViewFilter; label: string }[] = [
    { value: 'all',      label: 'Todos'     },
    { value: 'products', label: 'Productos' },
    { value: 'insumos',  label: 'Items'     },
    { value: 'low',      label: 'Reponer'   },
  ];

  // Tipos de productos (cargar una sola vez)
  productTypesResource = rxResource({
    stream: () => this.productService.fetchProductsType(),
  });

  productTypes = computed<ProductType[]>(() => {
    return valueOr<ProductType[]>(this.productTypesResource, []);
  });

  // Recursos - traemos todos los datos, filtrado se hace localmente
  inventoryResource = rxResource({
    stream: () => {
      return this.inventoryService.findAll({ page: 1, limit: 500 });
    },
  });

  productsResource = rxResource({
    stream: () => {
      return this.productService.fetchAllProducts();
    },
  });

  private readonly inventoryItems = computed(
    () => valueOr<PaginatedInventoryResponse | null>(this.inventoryResource, null)?.content ?? [],
  );
  private readonly products = computed(() => valueOr<Product[]>(this.productsResource, []));

  // Todos los items sin paginar (para calcular total)
  allUnifiedItems = computed<UnifiedInventoryItem[]>(() => {
    const filter = this.viewFilter();
    const searchQuery = this.searchTerm();
    const items: UnifiedInventoryItem[] = [];

    // Agregar insumos si corresponde
    // NOTA: Excluir BEVERAGE y DISPOSABLE ya que ahora son productos
    if (filter !== 'products') {
      for (const item of this.inventoryItems()) {
        
        // Excluir bebidas y descartables - ahora se manejan como productos
        if (item.type === InventoryType.BEVERAGE || item.type === InventoryType.DISPOSABLE) {
          continue;
        }
        
        // Filtrar por búsqueda
        if (!matchesSearch(item.name, searchQuery)) {
          continue;
        }
        
        items.push({
          id: item.id,
          name: item.name,
          itemType: 'inventory',
          quantity: item.quantity,
          unitOfMeasure: item.unitOfMeasure,
          inventoryType: item.type,
          minStock: item.minStock,
        });
      }
    }

    // Agregar productos si corresponde
    if (filter !== 'insumos') {
      const categoryFilter = this.productCategoryFilter();
      for (const prod of this.products()) {
        // Filtrar por búsqueda
        if (!matchesSearch(prod.name, searchQuery)) {
          continue;
        }
        
        // Filtrar por categoría si está seleccionada
        if (categoryFilter !== null && prod.productTypeId !== categoryFilter) {
          continue;
        }
        items.push({
          id: prod.id,
          name: prod.name,
          itemType: 'product',
          price: prod.price,
          description: prod.description,
          productTypeId: prod.productTypeId,
          productTypeName: prod.productTypeName,
          withoutRecipe: prod.withoutRecipe,
          quantity: prod.stock ?? undefined,  // stock directo del backend (para bebidas/descartables)
          minStock: prod.active ? (prod.minStock ?? undefined) : undefined,
        });
      }
    }

    return filter === 'low' ? items.filter(isLow) : items;
  });

  // Vista unificada PAGINADA
  unifiedItems = computed<UnifiedInventoryItem[]>(() => {
    const allItems = this.allUnifiedItems();
    const page = this.currentPage();
    const startIndex = (page - 1) * ITEMS_PER_PAGE;
    const endIndex = startIndex + ITEMS_PER_PAGE;
    return allItems.slice(startIndex, endIndex);
  });

  /** Solo la primera carga: al recargar se sigue mostrando la lista anterior. */
  isLoading = computed(() =>
    (this.inventoryResource.isLoading() && !this.inventoryResource.hasValue()) ||
    (this.productsResource.isLoading()  && !this.productsResource.hasValue())
  );

  loadError = computed(() => {
    const error = this.inventoryResource.error() ?? this.productsResource.error();
    return error ? errorMessage(error, 'Error al cargar el inventario.') : null;
  });

  totalPages = computed(() =>
    Math.ceil(this.allUnifiedItems().length / ITEMS_PER_PAGE)
  );

  // ── KPI computed ──────────────────────────────────────────────────
  totalInsumos   = computed(() =>
    this.inventoryItems()
      .filter((i) =>
        i.type !== InventoryType.BEVERAGE && i.type !== InventoryType.DISPOSABLE
      ).length
  );
  totalProductos = computed(() =>
    this.products().length
  );
  totalAll       = computed(() => this.totalInsumos() + this.totalProductos());

  // Helpers para template
  getCategoryLabel(item: UnifiedInventoryItem): string {
    if (item.itemType === 'product') {
      return item.productTypeName ?? 'Producto';
    }
    if (item.inventoryType) {
      return INVENTORY_TYPE_LABELS[item.inventoryType];
    }
    return 'Insumo';
  }

  getQuantityDisplay(item: UnifiedInventoryItem): string {
    if (item.itemType === 'product') {
      const typeName = item.productTypeName?.toUpperCase();
      if ((typeName === 'BEBIDAS' || typeName === 'DESCARTABLES') && item.quantity != null) {
        // Stock real del backend via FK directo (sin nombre matching)
        return item.quantity.toString();
      }
      // Para platos no hay stock directo (depende de ingredientes)
      return 'N/A';
    }
    return item.quantity?.toString() ?? '-';
  }

  getUnitOrPrice(item: UnifiedInventoryItem): string {
    if (item.itemType === 'product') {
      return `S/ ${item.price?.toFixed(2) ?? '0.00'}`;
    }
    if (item.unitOfMeasure) {
      return UNIT_OF_MEASURE_SYMBOLS[item.unitOfMeasure];
    }
    return '-';
  }

  // Acciones
  setFilter(filter: ViewFilter): void {
    this.viewFilter.set(filter);
    if (filter !== 'products') this.productCategoryFilter.set(null);
    this.paginationService.resetPage();
  }

  setCategoryFilter(categoryId: number | null): void {
    this.productCategoryFilter.set(categoryId);
    this.paginationService.resetPage();
  }

  onSearch(event: Event): void {
    this.searchTerm.set((event.target as HTMLInputElement).value);
    this.paginationService.resetPage();
  }

  protected reload() {
    this.productTypesResource.reload();
    this.inventoryResource.reload();
    this.productsResource.reload();
  }

  editItem(item: UnifiedInventoryItem): void {
    if (item.itemType === 'inventory') {
      this.router.navigate(['/inventory/edit-insumo', item.id], { queryParamsHandling: 'preserve' });
    } else {
      this.router.navigate(['/inventory/edit-product', item.id], { queryParamsHandling: 'preserve' });
    }
  }

  viewTabClass(filter: ViewFilter): string {
    return this.viewFilter() === filter
      ? 'bg-surface-nav text-text-primary shadow-sm'
      : 'text-text-secondary hover:text-text-primary hover:bg-surface-nav/50';
  }

  categoryBtnClass(id: number | null): string {
    return this.productCategoryFilter() === id
      ? 'bg-brand text-white'
      : 'bg-background-secondary text-gray-400 hover:text-white hover:bg-surface';
  }

  // ── Helpers visuales ────────────────────────────────────────────

  /** Icono Font Awesome para el tipo de ítem */
  getItemIcon(item: UnifiedInventoryItem): string {
    if (item.itemType === 'inventory') return 'fa-solid fa-flask';
    const t = item.productTypeName?.toUpperCase() ?? '';
    if (t.includes('BEBIDA')) return 'fa-solid fa-bottle-water';
    if (t.includes('DESCARTABLE')) return 'fa-solid fa-box';
    return 'fa-solid fa-utensils';
  }

  /** Color del icono */
  getItemIconColor(item: UnifiedInventoryItem): string {
    if (item.itemType === 'inventory') return 'text-amber-400';
    const t = item.productTypeName?.toUpperCase() ?? '';
    if (t.includes('BEBIDA')) return 'text-blue-400';
    if (t.includes('DESCARTABLE')) return 'text-gray-400';
    return 'text-brand';
  }

  /** Fondo del icono */
  getItemIconBg(item: UnifiedInventoryItem): string {
    if (item.itemType === 'inventory') return 'bg-amber-500/10';
    const t = item.productTypeName?.toUpperCase() ?? '';
    if (t.includes('BEBIDA')) return 'bg-blue-500/10';
    if (t.includes('DESCARTABLE')) return 'bg-gray-500/10';
    return 'bg-brand/10';
  }

  /** Color del stock según cantidad */
  getStockColorClass(item: UnifiedInventoryItem): string {
    const qty = item.quantity;
    if (qty == null) return 'text-text-muted';
    if (qty <= 0)    return 'text-red-400';
    if (isLow(item)) return 'text-amber-400';
    return 'text-status-ready';
  }

  /** Texto del stock con unidad */
  getStockDisplay(item: UnifiedInventoryItem): { value: string; label: string } {
    if (item.itemType === 'product') {
      const t = item.productTypeName?.toUpperCase() ?? '';
      if ((t.includes('BEBIDA') || t.includes('DESCARTABLE')) && item.quantity != null) {
        return { value: item.quantity.toString(), label: 'und' };
      }
      return { value: '—', label: item.withoutRecipe ? 'sin receta' : 'por receta' };
    }
    const symbol = item.unitOfMeasure ? UNIT_OF_MEASURE_SYMBOLS[item.unitOfMeasure] : '';
    return { value: item.quantity?.toString() ?? '—', label: symbol };
  }
}
