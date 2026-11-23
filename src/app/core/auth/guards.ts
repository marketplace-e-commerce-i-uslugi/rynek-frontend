import { inject } from '@angular/core';
import { CanActivateChildFn, CanActivateFn, Router } from '@angular/router';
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

/** Logowanie i rejestracja dla gości: zalogowany wraca na Start (albo na `next`, jeśli podano). */
export const guestGuard: CanActivateFn = (route) => {
  const auth = inject(AuthStore);
  if (!auth.isLoggedIn()) return true;
  const next = route.queryParamMap.get('next');
  return inject(Router).parseUrl(next && next.startsWith('/') && !next.startsWith('//') ? next : '/');
};

/**
 * Ekrany panelu sprzedawcy poza „Kanał” wymagają kanału (inaczej analytics, catalog i inne odpowiadają 403 „Najpierw załóż kanał”).
 * Bez kanału trafiasz na /sprzedawca/kanal, gdzie jest formularz jego założenia.
 */
export const channelGuard: CanActivateChildFn = (_route, state) => {
  const auth = inject(AuthStore);
  if (auth.user()?.channelId || state.url.split('?')[0] === '/sprzedawca/kanal') return true;
  return inject(Router).createUrlTree(['/sprzedawca/kanal']);
};
