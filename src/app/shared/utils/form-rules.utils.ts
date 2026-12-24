import { SchemaPath, validate } from '@angular/forms/signals';

/** Como `required`, pero tampoco acepta un texto formado solo por espacios. */
export function notBlank(path: SchemaPath<string>, message: string): void {
  validate(path, ({ value }) => (value().trim() ? null : { kind: 'blank', message }));
}

/** Stock desde el que se avisa: vacío equivale a 0, que avisa solo al agotarse. */
export function minimumStockError(value: number | null, whole: boolean) {
  const minimum = value ?? 0;
  if (minimum < 0) return { kind: 'min', message: 'No puede ser negativo' };
  return whole && !Number.isInteger(minimum)
    ? { kind: 'integer', message: 'Debe ser un número entero' }
    : null;
}

/** Solo números enteros; un campo vacío lo resuelve `required`. */
export function wholeNumber(path: SchemaPath<number | null>, message: string): void {
  validate(path, ({ value }) => {
    const current = value();
    return current === null || Number.isInteger(current) ? null : { kind: 'integer', message };
  });
}
