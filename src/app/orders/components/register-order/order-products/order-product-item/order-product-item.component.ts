import { LowerCasePipe, TitleCasePipe } from '@angular/common';
import { Component, computed, input, linkedSignal, output, signal } from '@angular/core';
import {
  PartialProductUpdate,
  Product,
  ProductsType,
} from '@src/app/products/interfaces/product.type';

interface CategoryVisual {
  icon:     string;
  gradient: string;   // CSS gradient inline style value
  iconCss:  string;   // color CSS value for the icon
}

const CATEGORY_VISUAL: Record<string, CategoryVisual> = {
  [ProductsType.ENTRADAS]:     { icon: 'fa-solid fa-leaf',        gradient: 'from oklch(0.55 0.14 160) to oklch(0.30 0.08 160)',  iconCss: 'oklch(0.75 0.16 160)' },
  [ProductsType.SEGUNDOS]:     { icon: 'fa-solid fa-bowl-food',   gradient: 'from oklch(0.60 0.14  55) to oklch(0.30 0.08  55)', iconCss: 'oklch(0.80 0.14  55)' },
  [ProductsType.BEBIDAS]:      { icon: 'fa-solid fa-glass-water', gradient: 'from oklch(0.55 0.14 240) to oklch(0.30 0.08 240)', iconCss: 'oklch(0.75 0.16 240)' },
  [ProductsType.DESCARTABLES]: { icon: 'fa-solid fa-box',         gradient: 'from oklch(0.45 0.02 265) to oklch(0.25 0.01 265)', iconCss: 'oklch(0.65 0.03 265)' },
  [ProductsType.CARTA]:        { icon: 'fa-solid fa-book-open',   gradient: 'from oklch(0.55 0.20 303) to oklch(0.30 0.10 303)', iconCss: 'oklch(0.75 0.22 303)' },
};

const FALLBACK_VISUAL: CategoryVisual = {
  icon:     'fa-solid fa-utensils',
  gradient: 'from oklch(0.50 0.18 303) to oklch(0.28 0.10 303)',
  iconCss:  'oklch(0.70 0.20 303)',
};

@Component({
  selector: 'app-order-product-item',
  imports: [TitleCasePipe, LowerCasePipe],
  templateUrl: './order-product-item.component.html',
})
export class OrderProductItemComponent {
  product  = input.required<Product>();
  isKitchen = input<boolean>(false);
  /** Sin stock, insumos o porciones del día. */
  soldOut = input(false);
  isUpdating = input(false);
  updateProductStatus = output<PartialProductUpdate>();

  isProductAvailable = computed(() => this.product().available && !this.soldOut());

  visual = computed<CategoryVisual>(() => {
    const type = this.product().productTypeName?.toUpperCase();
    return CATEGORY_VISUAL[type ?? ''] ?? FALLBACK_VISUAL;
  });

  textStatusProduct = computed(() =>
    this.product().available ? 'Disponible' : 'No disponible'
  );

  getColorProductStatus = computed(() =>
    this.product().available ? 'text-status-ready' : 'text-status-cancelled'
  );

  /** La foto de S3 no cargó: queda el ícono de la categoría hasta que llegue otra dirección. */
  protected readonly imageFailed = linkedSignal({
    source: () => this.product().imageUrl,
    computation: () => false,
  });

  protected readonly showDescription = signal(false);

  /** Tocar la tarjeta agrega el producto; tocar la descripción, no. */
  protected toggleDescription(event: Event) {
    event.stopPropagation();
    this.showDescription.update((shown) => !shown);
  }

  onSubmitProductStatus(toggle: HTMLInputElement) {
    const { id, available } = this.product();
    // El interruptor sigue al producto: solo cambia cuando el servidor lo confirma
    toggle.checked = available;
    this.updateProductStatus.emit({ id, available: !available });
  }
}
