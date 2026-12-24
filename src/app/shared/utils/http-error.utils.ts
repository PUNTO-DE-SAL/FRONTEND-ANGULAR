import { HttpErrorResponse } from '@angular/common/http';

const OFFLINE_MESSAGE = 'No hay conexión con el servidor. Revisa la red e inténtalo de nuevo.';

/** Mensaje que envía el backend, el del `Error` ya traducido por un servicio o `fallback`. */
export function errorMessage(error: unknown, fallback: string): string {
  if (error instanceof HttpErrorResponse) {
    // Sin respuesta: el navegador solo aporta un texto técnico en inglés
    if (error.status === 0) return OFFLINE_MESSAGE;
    return typeof error.error?.message === 'string' ? error.error.message : fallback;
  }
  return error instanceof Error && error.message ? error.message : fallback;
}

/** Error de servidor para devolver desde la acción de envío de un Signal Form. */
export function serverError(error: unknown, fallback: string) {
  return { kind: 'server', message: errorMessage(error, fallback) };
}
