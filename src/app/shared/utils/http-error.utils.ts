import { HttpErrorResponse } from '@angular/common/http';

const OFFLINE_MESSAGE = 'No hay conexión con el servidor. Revisa la red e inténtalo de nuevo.';

/** Se envió un cambio y no llegó respuesta: pudo guardarse o no. */
export class UnconfirmedWriteError extends Error {
  constructor() {
    super('Sin respuesta del servidor: no sabemos si se guardó. Revísalo antes de repetir.');
  }
}

/** Mensaje que envía el backend, el del `Error` ya traducido por un servicio o `fallback`. */
export function errorMessage(error: unknown, fallback: string): string {
  if (error instanceof HttpErrorResponse) {
    // Sin respuesta: el navegador solo aporta un texto técnico en inglés
    if (error.status === 0) return OFFLINE_MESSAGE;
    const message = errorBody(error)?.message;
    return typeof message === 'string' ? message : fallback;
  }
  return error instanceof Error && error.message ? error.message : fallback;
}

/** Con `responseType: 'text'` el error también llega como texto, aunque su contenido sea JSON. */
function errorBody({ error }: HttpErrorResponse): { message?: unknown } | null {
  if (typeof error !== 'string') return error;
  try {
    return JSON.parse(error);
  } catch {
    return null;
  }
}

/** Error de servidor para devolver desde la acción de envío de un Signal Form. */
export function serverError(error: unknown, fallback: string) {
  return { kind: 'server', message: errorMessage(error, fallback) };
}
