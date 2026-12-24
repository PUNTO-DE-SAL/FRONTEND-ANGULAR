import { HttpErrorResponse } from '@angular/common/http';

import { errorMessage } from './http-error.utils';

describe('errorMessage', () => {
  const http = (error: unknown, status = 409) => new HttpErrorResponse({ error, status });

  it('usa el mensaje del backend, también si llega como texto', () => {
    expect(errorMessage(http({ message: 'Mesa ocupada' }), 'Falló')).toBe('Mesa ocupada');
    expect(errorMessage(http('{"message":"Mesa ocupada"}'), 'Falló')).toBe('Mesa ocupada');
  });

  it('sin un mensaje legible usa el alternativo', () => {
    for (const body of [null, '', '<html>', 'null', '{}', { message: 5 }]) {
      expect(errorMessage(http(body), 'Falló')).toBe('Falló');
    }
  });
});
