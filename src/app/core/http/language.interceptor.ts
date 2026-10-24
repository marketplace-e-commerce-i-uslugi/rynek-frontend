import type { HttpInterceptorFn } from '@angular/common/http';

/** §1: Accept-Language: pl-PL — treści błędów po polsku. */
export const languageInterceptor: HttpInterceptorFn = (req, next) =>
  req.url.startsWith('/api/') && !req.headers.has('Accept-Language')
    ? next(req.clone({ setHeaders: { 'Accept-Language': 'pl-PL' } }))
    : next(req);
