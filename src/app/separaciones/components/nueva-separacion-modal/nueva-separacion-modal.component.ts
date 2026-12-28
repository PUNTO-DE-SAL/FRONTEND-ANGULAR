import { DecimalPipe } from '@angular/common';
import { Component, computed, ElementRef, inject, input, output, signal, viewChildren } from '@angular/core';
import { form, FormField, FormRoot, required, validate } from '@angular/forms/signals';
import { firstValueFrom } from 'rxjs';

import {
  CustomerOption,
  CustomerSearchComponent,
} from '@clients/components/customer-search/customer-search.component';
import { Pensionista } from '@pensionistas/interfaces/pensionista.interface';
import { ProductoParaSeparacion } from '@separaciones/interfaces/separacion.interface';
import { SeparacionService } from '@separaciones/services/separacion.service';
import { FieldErrorComponent } from '@shared/components/field-error/field-error.component';
import { serverError } from '@shared/utils/http-error.utils';
import { SkeletonComponent } from '@shared/components/skeleton/skeleton.component';
import { orderTotal } from '@orders/utils/order-pricing';
import { ProductsType } from '@products/interfaces/product.type';
import { groupByType } from '@separaciones/utils/product-groups';

interface ItemCart {
  producto: ProductoParaSeparacion;
  quantity: number;
}

interface SeparacionForm {
  mode: 'pensionista' | 'libre';
  customer: CustomerOption | null;
  /** Un `select` nativo trabaja con texto: se convierte a número al enviar. */
  pensionistaId: string;
  notes: string;
  cart: ItemCart[];
}

/** Tipos que cuentan como un menú del plan. */
const MENU_TYPES: string[] = [ProductsType.SEGUNDOS, ProductsType.CARTA];

const freeCredits = ({ creditsRemaining, creditsReserved }: Pensionista) =>
  Math.max(0, creditsRemaining - (creditsReserved ?? 0));

@Component({
  selector: 'app-nueva-separacion-modal',
  imports: [SkeletonComponent, DecimalPipe, FormField, FormRoot, CustomerSearchComponent, FieldErrorComponent],
  templateUrl: './nueva-separacion-modal.component.html',
})
export class NuevaSeparacionModalComponent {
  private readonly separacionService = inject(SeparacionService);

  readonly pensionistas = input<Pensionista[]>([]);
  readonly productosParaModal = input<ProductoParaSeparacion[]>([]);
  readonly menuLoading = input(false);
  readonly productsLoading = input(false);

  readonly confirmed = output<void>();
  readonly cancelled = output<void>();

  private readonly data = signal<SeparacionForm>({
    mode: 'libre',
    customer: null,
    pensionistaId: '',
    notes: '',
    cart: [],
  });

  protected readonly separacionForm = form(
    this.data,
    (path) => {
      required(path.customer, {
        when: ({ valueOf }) => valueOf(path.mode) === 'libre',
        message: 'Selecciona un cliente.',
      });
      required(path.pensionistaId, {
        when: ({ valueOf }) => valueOf(path.mode) === 'pensionista',
        message: 'Selecciona un pensionista.',
      });
      validate(path.cart, ({ value }) =>
        value().length ? null : { kind: 'empty', message: 'Agrega al menos un plato.' },
      );
    },
    { submission: { action: () => this.save() } },
  );

  /** Por tipo; dentro de cada uno, primero lo disponible y en orden alfabético. */
  protected readonly groups = computed(() => groupByType(this.productosParaModal()));

  private readonly sections = viewChildren<ElementRef<HTMLElement>>('section');

  protected readonly mode = computed(() => this.data().mode);
  protected readonly cart = computed(() => this.data().cart);
  private readonly quantities = computed(
    () => new Map(this.cart().map(({ producto, quantity }) => [producto.productId, quantity])),
  );

  protected readonly pensionista = computed(() => {
    const { mode, pensionistaId } = this.data();
    return mode === 'pensionista'
      ? (this.pensionistas().find(({ id }) => id === Number(pensionistaId)) ?? null)
      : null;
  });
  /** Un crédito por menú: cada segundo o plato a la carta, y al menos uno por separación. */
  protected readonly credits = computed(() =>
    Math.max(
      1,
      this.cart()
        .filter(({ producto }) => MENU_TYPES.includes(producto.productType.toUpperCase()))
        .reduce((sum, { quantity }) => sum + quantity, 0),
    ),
  );
  protected readonly availableCredits = computed(() => {
    const pensionista = this.pensionista();
    return pensionista ? freeCredits(pensionista) : 0;
  });
  protected readonly freeCredits = freeCredits;

  protected readonly totalEstimado = computed(() => {
    const pensionista = this.pensionista();
    if (pensionista) return this.credits() * pensionista.planPricePerMeal;
    return orderTotal(
      this.cart().map(({ producto, quantity }) => ({
        typeName: producto.productType,
        quantity,
        unitPrice: producto.productPrice,
      })),
    );
  });

  protected goTo(index: number) {
    this.sections()[index]?.nativeElement.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  protected setMode(mode: SeparacionForm['mode']) {
    this.data.update((data) => ({ ...data, mode }));
  }

  protected quantityOf(productId: number): number {
    return this.quantities().get(productId) ?? 0;
  }

  protected changeQuantity(producto: ProductoParaSeparacion, delta: number) {
    const current = this.quantityOf(producto.productId);
    const quantity = Math.max(0, Math.min(current + delta, producto.remainingPortions ?? Infinity));
    if (quantity === current) return;

    this.data.update((data) => ({
      ...data,
      cart:
        current === 0
          ? [...data.cart, { producto, quantity }]
          : data.cart
              .map((item) =>
                item.producto.productId === producto.productId ? { ...item, quantity } : item,
              )
              .filter((item) => item.quantity > 0),
    }));
  }

  private async save() {
    const { mode, customer, pensionistaId, notes, cart } = this.data();
    try {
      await firstValueFrom(
        this.separacionService.create({
          items: cart.map(({ producto, quantity }) => ({ productId: producto.productId, quantity })),
          notes: notes || null,
          ...(mode === 'pensionista'
            ? { pensionistaId: Number(pensionistaId) }
            : { customerId: customer!.id }),
        }),
      );
      this.confirmed.emit();
      return null;
    } catch (error) {
      return serverError(error, 'Error al guardar la separación');
    }
  }
}
