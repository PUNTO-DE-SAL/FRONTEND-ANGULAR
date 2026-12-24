import { SchemaPath, validate } from '@angular/forms/signals';

/** Como `required`, pero tampoco acepta un texto formado solo por espacios. */
export function notBlank(path: SchemaPath<string>, message: string): void {
  validate(path, ({ value }) => (value().trim() ? null : { kind: 'blank', message }));
}

/** Solo números enteros; un campo vacío lo resuelve `required`. */
export function wholeNumber(path: SchemaPath<number | null>, message: string): void {
  validate(path, ({ value }) => {
    const current = value();
    return current === null || Number.isInteger(current) ? null : { kind: 'integer', message };
  });
}
