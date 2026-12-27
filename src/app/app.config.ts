import {
  ApplicationConfig,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { PreloadAllModules, provideRouter, withComponentInputBinding, withPreloading } from '@angular/router';
import {
  provideHttpClient,
  withInterceptors,
} from '@angular/common/http';

import { loggingInterpcetor } from '@shared/components/interceptors/logging.interceptor';
import { connectionInterceptor } from '@shared/components/interceptors/connection.interceptor';
import { authInterceptor } from '@auth/interceptors/auth.interceptor';
import { routes } from './app.routes';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    // Con la primera pantalla abierta descarga las demás, para que cambiar de página sea inmediato
    provideRouter(routes, withComponentInputBinding(), withPreloading(PreloadAllModules)),
    provideHttpClient(
      withInterceptors([loggingInterpcetor, authInterceptor, connectionInterceptor])
    ),
  ],
};
