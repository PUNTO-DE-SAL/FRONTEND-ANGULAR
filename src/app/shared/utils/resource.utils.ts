import { computed, debounced, linkedSignal, Resource, Signal } from '@angular/core';

/**
 * Valor de un recurso o `fallback` si todavía no lo tiene.
 * Leer `resource.value()` directamente lanza una excepción cuando la petición falló.
 */
export function valueOr<T>(resource: Resource<T | undefined>, fallback: T): T {
  return resource.hasValue() ? (resource.value() as T) : fallback;
}

/**
 * Está cargando y todavía no hay nada que mostrar. Al recargar tras guardar es `false`:
 * la lista sigue en pantalla, sin perder su posición, hasta que llegan los datos nuevos.
 */
export function isFirstLoad(resource: Resource<unknown>): boolean {
  return resource.isLoading() && !resource.hasValue();
}

/**
 * Último valor cargado: se conserva mientras se recarga y si la recarga falla.
 * `key` identifica lo que se pidió (página, filtros): si cambia, lo anterior ya no sirve.
 */
export function lastValue<T>(
  resource: Resource<T | undefined>,
  key: () => unknown,
): Signal<T | undefined> {
  const kept = linkedSignal<Kept<T>, Kept<T>>({
    source: () => ({
      key: JSON.stringify(key()),
      value: valueOr<T | undefined>(resource, undefined),
    }),
    computation: (current, previous) =>
      current.value === undefined && previous?.value.key === current.key
        ? previous.value
        : current,
  });
  return computed(() => kept().value);
}

interface Kept<T> {
  key: string;
  value: T | undefined;
}

/** Sigue a `source` cuando deja de cambiar durante `ms` milisegundos. */
export function debouncedSignal<T>(source: Signal<T>, ms: number): Signal<T> {
  // `debounced` es experimental en Angular 22: se usa solo aquí
  return debounced(source, ms).value;
}
