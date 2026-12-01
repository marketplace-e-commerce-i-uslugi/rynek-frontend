import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import { registerLocaleData } from '@angular/common';
import localePl from '@angular/common/locales/pl';
import {
  ApplicationConfig, inject, LOCALE_ID, provideAppInitializer, provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { provideRouter, withComponentInputBinding, withInMemoryScrolling, withRouterConfig } from '@angular/router';
import { routes } from './app.routes';
import { authInterceptor } from './core/auth/auth.interceptor';
import { AuthStore } from './core/auth/auth.store';
import { RuntimeConfig } from './core/config/runtime-config';
import { idempotencyInterceptor } from './core/http/idempotency.interceptor';
import { languageInterceptor } from './core/http/language.interceptor';
import { mockInterceptor } from './core/http/mock.interceptor';

registerLocaleData(localePl);

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    { provide: LOCALE_ID, useValue: 'pl' },
    // computed: anulowane „Wstecz” (np. niezapisane zmiany w kreatorze) zostawia historię i adres bez zmian.
    provideRouter(routes, withComponentInputBinding(), withInMemoryScrolling({ scrollPositionRestoration: 'top', anchorScrolling: 'enabled' }), withRouterConfig({ canceledNavigationResolution: 'computed' })),
    // Kolejność ma znaczenie: mockInterceptor jest najbliżej sieci, żeby widzieć surowy status z backendu (501 itd.).
    provideHttpClient(withFetch(), withInterceptors([authInterceptor, languageInterceptor, idempotencyInterceptor, mockInterceptor])),
    provideAppInitializer(() => inject(RuntimeConfig).load()),
    provideAppInitializer(() => inject(AuthStore).restore()),
  ],
};
