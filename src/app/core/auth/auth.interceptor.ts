import { HttpErrorResponse, HttpInterceptorFn, HttpRequest } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, Observable, shareReplay, switchMap, throwError } from 'rxjs';
import { IdentityApi } from '../api/identity.api';
import type { AuthTokens } from '../api/models';
import { AuthStore } from './auth.store';

let refreshInFlight: Observable<AuthTokens> | null = null;

/** Publiczne wywołania identity: bez tokenu, bo wygasły token nie może zablokować logowania ani własnego odnowienia. */
const PUBLIC_AUTH_PATHS = ['/api/v1/auth/register', '/api/v1/auth/login', '/api/v1/auth/oauth/', '/api/v1/auth/refresh', '/api/v1/auth/password/'];

const withToken = (req: HttpRequest<unknown>, token: string | null) =>
  token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req;

/**
 * Dodaje Bearer do żądań /api. Przy 401 jednorazowo odświeża token (POST /auth/refresh) i powtarza żądanie;
 * gdy odświeżenie się nie uda — czyści sesję i przechodzi do logowania.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith('/api/')) return next(req);
  const auth = inject(AuthStore);
  const identity = inject(IdentityApi);
  const router = inject(Router);
  const isAuthCall = req.url.includes('/api/v1/auth/');
  const isPublicAuthCall = PUBLIC_AUTH_PATHS.some((path) => req.url.startsWith(path));

  return next(withToken(req, isPublicAuthCall ? null : auth.accessToken())).pipe(
    catchError((error: unknown) => {
      const refreshToken = auth.refreshTokenValue();
      if (!(error instanceof HttpErrorResponse) || error.status !== 401 || isAuthCall || !refreshToken) {
        return throwError(() => error);
      }
      refreshInFlight ??= identity.refreshToken(refreshToken).pipe(shareReplay(1));
      return refreshInFlight.pipe(
        switchMap((tokens) => {
          refreshInFlight = null;
          auth.setTokens(tokens);
          return next(withToken(req, tokens.accessToken));
        }),
        catchError((refreshError: unknown) => {
          refreshInFlight = null;
          // Dwie karty odświeżyły ten sam token naraz: wygrała druga karta i zapisała nowe tokeny we wspólnym localStorage.
          const fromOtherTab = auth.adoptTokensFromOtherTab();
          if (fromOtherTab) return next(withToken(req, fromOtherTab.accessToken));
          auth.clear();
          // Przy starcie aplikacji (odświeżenie strony) router nie ma jeszcze adresu: router.url to wtedy „/”.
          const returnUrl = router.navigated ? router.url : window.location.pathname + window.location.search;
          void router.navigate(['/logowanie'], { queryParams: { next: returnUrl } });
          return throwError(() => refreshError);
        }),
      );
    }),
  );
};
