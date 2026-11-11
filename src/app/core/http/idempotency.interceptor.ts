import type { HttpInterceptorFn } from '@angular/common/http';

/** Endpointy, które wg §1 wymagają nagłówka Idempotency-Key, oraz zwrot środków (ponowienie nie zwraca drugi raz). */
const IDEMPOTENT = [/\/api\/v1\/orders$/, /\/api\/v1\/payments$/, /\/api\/v1\/bookings$/, /\/api\/v1\/payments\/[^/]+\/refund$/];

export const idempotencyInterceptor: HttpInterceptorFn = (req, next) => {
  if (req.method !== 'POST' || req.headers.has('Idempotency-Key') || !IDEMPOTENT.some((re) => re.test(req.url))) {
    return next(req);
  }
  return next(req.clone({ setHeaders: { 'Idempotency-Key': crypto.randomUUID() } }));
};
