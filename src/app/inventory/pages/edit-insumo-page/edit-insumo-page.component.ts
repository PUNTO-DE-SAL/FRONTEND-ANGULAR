import { Component, computed, inject, input, linkedSignal, numberAttribute, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { form, FormRoot } from '@angular/forms/signals';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';

import { ConfirmDialogComponent } from '@shared/components/confirm-dialog/confirm-dialog.component';
import { FieldErrorComponent } from '@shared/components/field-error/field-error.component';
import { LoadErrorComponent } from '@shared/components/load-error/load-error.component';
import { errorMessage, serverError } from '@shared/utils/http-error.utils';
import { valueOr } from '@shared/utils/resource.utils';
import { InsumoFieldsComponent } from '../../components/insumo-fields/insumo-fields.component';
import { EMPTY_INSUMO, InsumoForm, insumoSchema, toInventoryUpdate } from '../../forms/insumo.form';
import { INVENTORY_TYPE_LABELS, InventoryItem } from '../../interfaces/inventory.interface';
import { InventoryService } from '../../services/inventory.service';
import { SkeletonComponent } from '@shared/components/skeleton/skeleton.component';

@Component({
  selector: 'app-edit-insumo-page',
  imports: [
    SkeletonComponent,
    InsumoFieldsComponent,
    FormRoot,
    FieldErrorComponent,
    LoadErrorComponent,
    ConfirmDialogComponent,
  ],
  templateUrl: './edit-insumo-page.component.html',
})
export class EditInsumoPageComponent {
  private readonly inventoryService = inject(InventoryService);
  private readonly router = inject(Router);

  /** Parámetro `:id` de la ruta. */
  readonly id = input.required({ transform: numberAttribute });

  protected readonly typeLabels = INVENTORY_TYPE_LABELS;

  protected readonly itemResource = rxResource({
    params: () => this.id(),
    stream: ({ params }) => this.inventoryService.getById(params),
  });
  protected readonly item = computed(() => valueOr<InventoryItem | null>(this.itemResource, null));

  protected readonly insumoForm = form(
    linkedSignal<InsumoForm>(() => {
      const item = this.item();
      return item
        ? { name: item.name, quantity: item.quantity, unit: item.unitOfMeasure, minStock: item.minStock }
        : EMPTY_INSUMO;
    }),
    insumoSchema,
    { submission: { action: () => this.save() } },
  );

  protected readonly confirmingDelete = signal(false);
  protected readonly isDeleting = signal(false);
  protected readonly deleteError = signal<string | null>(null);

  protected goBack() {
    this.router.navigate(['/inventory/list'], { queryParamsHandling: 'preserve' });
  }

  protected askDelete() {
    this.deleteError.set(null);
    this.confirmingDelete.set(true);
  }

  protected async delete() {
    this.isDeleting.set(true);
    try {
      await firstValueFrom(this.inventoryService.delete(this.id()));
      this.goBack();
    } catch (error) {
      this.deleteError.set(errorMessage(error, 'Error al eliminar el insumo'));
    } finally {
      this.isDeleting.set(false);
    }
  }

  private async save() {
    try {
      await firstValueFrom(
        this.inventoryService.update(this.id(), toInventoryUpdate(this.insumoForm().value(), this.item()!)),
      );
      this.goBack();
      return null;
    } catch (error) {
      return serverError(error, 'Error al actualizar el insumo');
    }
  }
}
