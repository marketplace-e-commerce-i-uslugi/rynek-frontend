import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { HttpParams } from '@angular/common/http';
import { MockDb } from '../mock/mock-db';
import { matchRoute, MockHttpError } from '../mock/mock-registry';
import { MOCK_ROUTES } from '../mock/mock-routes';
import { Apis } from './apis';
import { ENDPOINTS } from './endpoint-manifest';

/** Ścieżka z manifestu z parametrami podstawionymi tak jak w `call` (wartość 'x'). */
const concrete = (path: string) => path.replace(/\{\w+\}/g, 'x');

/**
 * Pokrycie mikroserwisów: frontend zna każdy publiczny endpoint z README serwisów (180 = 165 z dokumentu architektury, czyli
 * 179 HTTP − 10 /internal − 3 webhooki − 1 callback OAuth, plus odrzucenie zwrotu w order-service i przyjęcie proponowanego
 * terminu w booking-service oraz odczyt rachunku do wypłat w payment-service, odczyt preferencji i sprawdzenie zapisania oferty w identity oraz cztery endpointy moderacji zgłoszeń w engagement), każdy klient wysyła
 * dokładnie właściwą metodę i ścieżkę, a mock ma dla każdego handler. Strony symulatorów (/payments/sandbox, /shipping/sandbox)
 * otwiera przeglądarka, nie klient API, więc ich tu nie ma.
 */
describe('endpoint manifest', () => {
  it('obejmuje 180 publicznych endpointów bez duplikatów', () => {
    expect(ENDPOINTS.length).toBe(180);
    const keys = new Set(ENDPOINTS.map((e) => `${e.verb} ${e.path}`));
    expect(keys.size).toBe(ENDPOINTS.length);
  });

  it('obejmuje wszystkie 16 mikroserwisów za gateway', () => {
    expect(new Set(ENDPOINTS.map((e) => e.service)).size).toBe(16);
  });

  describe('klienty API', () => {
    let apis: Apis;
    let http: HttpTestingController;

    beforeEach(() => {
      TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
      apis = TestBed.inject(Apis);
      http = TestBed.inject(HttpTestingController);
    });

    afterEach(() => http.verify());

    for (const e of ENDPOINTS) {
      it(`${e.verb} ${e.path} → ${e.java}`, () => {
        e.call(apis).subscribe();
        const req = http.expectOne((r) => r.method === e.verb && r.url === concrete(e.path));
        req.flush(req.request.responseType === 'blob' ? new Blob() : null);
      });
    }
  });

  describe('mocki', () => {
    for (const e of ENDPOINTS) {
      it(`ma handler dla ${e.verb} ${e.path}`, () => {
        const match = matchRoute(MOCK_ROUTES, e.verb, concrete(e.path));
        expect(match?.route.path).toBe(e.path);
        // Handler musi się wykonać: wynik albo kontrolowany błąd RFC 7807 (np. 404 dla nieistniejącego 'x').
        try {
          match!.route.handler({ params: match!.params, query: new HttpParams(), body: {}, db: new MockDb() });
        } catch (err) {
          expect(err).toBeInstanceOf(MockHttpError);
        }
      });
    }

    it('nie ma handlerów spoza manifestu', () => {
      const manifest = new Set(ENDPOINTS.map((e) => `${e.verb} ${e.path}`));
      expect(MOCK_ROUTES.filter((r) => !manifest.has(`${r.verb} ${r.path}`)).map((r) => `${r.verb} ${r.path}`)).toEqual([]);
    });
  });
});
