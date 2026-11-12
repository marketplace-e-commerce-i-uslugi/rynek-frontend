import { HttpErrorResponse, HttpHeaders, HttpInterceptorFn, HttpRequest, HttpResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, delay, Observable, of, throwError, timer, mergeMap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ApiModeService } from '../api-mode';
import { DataSourceTracker, MockReason } from '../data-source';
import { mockDb } from '../mock/mock-db';
import { matchRoute, MockHttpError, MockMatch } from '../mock/mock-registry';
import { MOCK_ROUTES } from '../mock/mock-routes';

/** Statusy, przy których tryb 'auto' przechodzi na dane przykładowe: brak implementacji albo niedziałający serwis/gateway. */
const FALLBACK_STATUSES = new Set([0, 501, 502, 503, 504]);

/** Identyfikatory z danych przykładowych (of-wiertarka, ch-em…). Prawdziwy backend ma tylko UUID-y, więc takiego id nie zna. */
const SAMPLE_ID = /^(of|ch|ord|bk|q|rv|chat|m|n|vid|ss|addr|u)-/;

function hasSampleId(params: Record<string, string>): boolean {
  return Object.entries(params).some(([name, value]) => name.endsWith('Id') && SAMPLE_ID.test(value));
}

function runMock(match: MockMatch, req: HttpRequest<unknown>): Observable<HttpResponse<unknown>> {
  const latency = environment.mockLatencyMs;
  const headers = new HttpHeaders({ 'X-Rynek-Mock': 'true' });
  try {
    const body = match.route.handler({ params: match.params, query: req.params, body: req.body, db: mockDb });
    // Handler zwraca żywe obiekty z bazy w pamięci — klon chroni stan mocka przed mutacjami w komponentach.
    const safe = body instanceof Blob || body === undefined ? body : structuredClone(body);
    return of(new HttpResponse({ status: body === undefined ? 204 : 200, body: safe ?? null, headers, url: req.url })).pipe(delay(latency));
  } catch (e) {
    if (e instanceof MockHttpError) {
      return timer(latency).pipe(
        mergeMap(() => throwError(() => new HttpErrorResponse({ status: e.status, error: e.toProblem(req.url), headers, url: req.url }))),
      );
    }
    return throwError(() => e);
  }
}

/**
 * Mock-fallback dla wszystkich mikroserwisów:
 *  - 'mock' → od razu odpowiedź z handlera,
 *  - 'auto' → prawdziwe API; przy 501 / 0 / 502–504 odpowiedź z handlera,
 *  - 'live' → bez zmian.
 * Każde użycie mocka trafia do DataSourceTracker (plakietka „Dane przykładowe”).
 */
export const mockInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith('/api/')) return next(req);
  const mode = inject(ApiModeService).mode();
  if (mode === 'live') return next(req);

  const match = matchRoute(MOCK_ROUTES, req.method, req.url);
  if (!match) return next(req);

  const tracker = inject(DataSourceTracker);
  const respond = (reason: MockReason) => {
    tracker.record({ endpoint: `${match.route.verb} ${match.route.path}`, service: match.route.service, reason });
    return runMock(match, req);
  };

  if (mode === 'mock') return respond('mock-mode');
  // Oferta, kanał itp. z danych przykładowych nie istnieje w backendzie, więc nie wołamy go (inaczej 400 albo 404 zamiast mocka).
  if (hasSampleId(match.params)) return respond('sample-id');
  return next(req).pipe(
    catchError((error: unknown) =>
      error instanceof HttpErrorResponse && FALLBACK_STATUSES.has(error.status)
        ? respond(error.status === 501 ? 'not-implemented' : 'service-down')
        : throwError(() => error),
    ),
  );
};
