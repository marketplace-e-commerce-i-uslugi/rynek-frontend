import { HttpErrorResponse, HttpInterceptorFn, HttpRequest } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, Observable, shareReplay, switchMap, throwError } from 'rxjs';
import { IdentityApi } from '../api/identity.api';
import type { AuthTokens } from '../api/models';
import { AuthStore } from './auth.store';

let refreshInFlight: Observable<AuthTokens> | null = null;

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

  return next(withToken(req, auth.accessToken())).pipe(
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
          auth.clear();
          void router.navigate(['/logowanie'], { queryParams: { next: router.url } });
          return throwError(() => refreshError);
        }),
      );
    }),
  );
};
