import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthStore } from './auth.store';

/** Wymaga zalogowania; w przeciwnym razie przekierowuje do /logowanie?next=… */
export const authGuard: CanActivateFn = (_route, state) => {
  const auth = inject(AuthStore);
  return auth.isLoggedIn() ? true : inject(Router).createUrlTree(['/logowanie'], { queryParams: { next: state.url } });
};

/** Moderacja (panel administratora): rola ADMIN, nadawana poza aplikacją. Inni wracają na Start. */
export const adminGuard: CanActivateFn = (_route, state) => {
  const auth = inject(AuthStore);
  const router = inject(Router);
  if (!auth.isLoggedIn()) return router.createUrlTree(['/logowanie'], { queryParams: { next: state.url } });
  return auth.isAdmin() ? true : router.createUrlTree(['/']);
};

/** Panel sprzedawcy: rola MERCHANT lub SERVICE_PROVIDER. Bez roli → wybór ról w onboardingu. */
export const sellerGuard: CanActivateFn = (_route, state) => {
  const auth = inject(AuthStore);
  const router = inject(Router);
  if (!auth.isLoggedIn()) return router.createUrlTree(['/logowanie'], { queryParams: { next: state.url } });
  return auth.isSeller() ? true : router.createUrlTree(['/witaj'], { queryParams: { rola: 'sprzedawca' } });
};
