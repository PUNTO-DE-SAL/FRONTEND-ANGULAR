import { Component, inject, signal } from '@angular/core';
import { form, FormRoot } from '@angular/forms/signals';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';

import { FieldErrorComponent } from '@shared/components/field-error/field-error.component';
import { serverError } from '@shared/utils/http-error.utils';
import { InsumoFieldsComponent } from '../../components/insumo-fields/insumo-fields.component';
import { EMPTY_INSUMO, insumoSchema, toInventoryRequest } from '../../forms/insumo.form';
import { InventoryService } from '../../services/inventory.service';

@Component({
  selector: 'app-add-insumo-page',
  imports: [InsumoFieldsComponent, FormRoot, FieldErrorComponent],
  templateUrl: './add-insumo-page.component.html',
})
export class AddInsumoPageComponent {
  private readonly inventoryService = inject(InventoryService);
  private readonly router = inject(Router);

  protected readonly insumoForm = form(signal(EMPTY_INSUMO), insumoSchema, {
    submission: { action: () => this.save() },
  });

  protected goBack() {
    this.router.navigate(['/inventory/list'], { queryParamsHandling: 'preserve' });
  }

  private async save() {
    try {
      await firstValueFrom(
        this.inventoryService.create(toInventoryRequest(this.insumoForm().value())),
      );
      this.goBack();
      return null;
    } catch (error) {
      return serverError(error, 'Error al crear el ingrediente');
    }
  }
}
