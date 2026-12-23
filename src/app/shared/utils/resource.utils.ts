import { debounced, Resource, Signal } from '@angular/core';

/**
 * Valor de un recurso o `fallback` si todavía no lo tiene.
 * Leer `resource.value()` directamente lanza una excepción cuando la petición falló.
 */
export function valueOr<T>(resource: Resource<T | undefined>, fallback: T): T {
  return resource.hasValue() ? (resource.value() as T) : fallback;
}

/** Sigue a `source` cuando deja de cambiar durante `ms` milisegundos. */
export function debouncedSignal<T>(source: Signal<T>, ms: number): Signal<T> {
  // `debounced` es experimental en Angular 22: se usa solo aquí
  return debounced(source, ms).value;
}
