import { Component, inject, input, linkedSignal, output, signal } from '@angular/core';
import { form, FormField, FormRoot, max, min, pattern, required } from '@angular/forms/signals';
import { firstValueFrom } from 'rxjs';

import { ConfirmDialogComponent } from '@shared/components/confirm-dialog/confirm-dialog.component';
import { FieldErrorComponent } from '@shared/components/field-error/field-error.component';
import { wholeNumber } from '@shared/utils/form-rules.utils';
import { errorMessage, serverError } from '@shared/utils/http-error.utils';
import { ContentTable } from '../../interfaces/table.interface';
import { TableService } from '../../services/table.service';

interface TableForm {
  number: string;
  capacity: number | null;
  floor: number | null;
}

/** Crea una mesa o, si recibe una, la edita o elimina. */
@Component({
  selector: 'app-table-form-modal',
  imports: [FormField, FormRoot, FieldErrorComponent, ConfirmDialogComponent],
  templateUrl: './table-form-modal.component.html',
})
export class TableFormModalComponent {
  private readonly service = inject(TableService);

  readonly table = input<ContentTable | null>(null);

  readonly saved = output<void>();
  readonly deleted = output<ContentTable>();
  readonly cancelled = output<void>();

  protected readonly confirmingDelete = signal(false);
  protected readonly deleting = signal(false);
  protected readonly deleteError = signal<string | null>(null);

  protected readonly tableForm = form(
    linkedSignal<TableForm>(() => {
      const { number, capacity, floor } = this.table() ?? { number: '', capacity: 4, floor: 1 };
      return { number, capacity, floor };
    }),
    (path) => {
      required(path.number, { message: 'Ingresa el número de mesa.' });
      pattern(path.number, /^[1-9]\d{0,2}$/, { message: 'Debe ser un número entre 1 y 999.' });
      required(path.capacity, { message: 'Ingresa la capacidad.' });
      min(path.capacity, 1, { message: 'Mínimo 1 persona.' });
      max(path.capacity, 50, { message: 'Máximo 50 personas.' });
      wholeNumber(path.capacity, 'Debe ser un número entero.');
      required(path.floor, { message: 'Ingresa el piso.' });
      min(path.floor, 1, { message: 'El piso mínimo es 1.' });
      max(path.floor, 20, { message: 'El piso máximo es 20.' });
      wholeNumber(path.floor, 'Debe ser un número entero.');
    },
    { submission: { action: () => this.save() } },
  );

  protected askDelete() {
    this.deleteError.set(null);
    this.confirmingDelete.set(true);
  }

  protected async delete(table: ContentTable) {
    this.deleting.set(true);
    this.deleteError.set(null);
    try {
      await firstValueFrom(this.service.delete(table.id));
      this.deleted.emit(table);
    } catch (error) {
      this.deleteError.set(errorMessage(error, 'No se pudo eliminar la mesa'));
    } finally {
      this.deleting.set(false);
    }
  }

  private async save() {
    const { number, capacity, floor } = this.tableForm().value();
    const request = { number, capacity: capacity!, floor: floor! };
    const table = this.table();
    try {
      await firstValueFrom(
        table ? this.service.update(table.id, request) : this.service.create(request),
      );
      this.saved.emit();
      return null;
    } catch (error) {
      return serverError(error, 'No se pudo guardar la mesa');
    }
  }
}
