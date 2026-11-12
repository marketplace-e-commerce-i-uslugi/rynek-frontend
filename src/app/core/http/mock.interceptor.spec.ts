import { HttpClient, HttpErrorResponse, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { ApiModeService } from '../api-mode';
import type { ApiMode } from '../../../environments/environment.model';
import type { Offer } from '../api/models';
import { DataSourceTracker } from '../data-source';
import { resetMockDb } from '../mock/mock-db';
import { mockInterceptor } from './mock.interceptor';

const NOT_IMPLEMENTED = { status: 501, statusText: 'Not Implemented' };

describe('mockInterceptor', () => {
  let http: HttpClient;
  let backend: HttpTestingController;
  let tracker: DataSourceTracker;

  function setup(mode: ApiMode): void {
    TestBed.configureTestingModule({ providers: [provideHttpClient(withInterceptors([mockInterceptor])), provideHttpClientTesting()] });
    TestBed.inject(ApiModeService).set(mode);
    http = TestBed.inject(HttpClient);
    backend = TestBed.inject(HttpTestingController);
    tracker = TestBed.inject(DataSourceTracker);
  }

  beforeEach(() => resetMockDb());
  afterEach(() => backend.verify());

  it('auto: przy 501 z backendu odpowiada mock i zapisuje to w trackerze', async () => {
    setup('auto');
    const res = firstValueFrom(http.get<{ questions: unknown[] }>('/api/v1/offers/6f1c2a3e-1111-4222-8333-444455556666/questions'));
    backend.expectOne('/api/v1/offers/6f1c2a3e-1111-4222-8333-444455556666/questions').flush(null, NOT_IMPLEMENTED);
    await res;
    expect(tracker.mocked()).toEqual([{ endpoint: 'GET /api/v1/offers/{offerId}/questions', service: 'engagement', reason: 'not-implemented' }]);
  });

  it('auto: identyfikator z danych przykładowych idzie od razu do mocka, bez wołania backendu', async () => {
    setup('auto');
    const offer = await firstValueFrom(http.get<Offer>('/api/v1/offers/of-wiertarka'));
    backend.expectNone('/api/v1/offers/of-wiertarka');
    expect(offer.title).toContain('Wiertarka');
    expect(tracker.mocked()).toEqual([{ endpoint: 'GET /api/v1/offers/{offerId}', service: 'catalog', reason: 'sample-id' }]);
  });

  it('auto: gdy backend odpowiada danymi, zostają prawdziwe dane', async () => {
    setup('auto');
    const res = firstValueFrom(http.get<{ title: string }>('/api/v1/offers/abc'));
    backend.expectOne('/api/v1/offers/abc').flush({ title: 'Z backendu' });
    expect((await res).title).toBe('Z backendu');
    expect(tracker.count()).toBe(0);
  });

  it('auto: niedziałający serwis (504 z proxy) też przechodzi na mock', async () => {
    setup('auto');
    const res = firstValueFrom(http.get<unknown[]>('/api/v1/feed/chips'));
    backend.expectOne('/api/v1/feed/chips').flush(null, { status: 504, statusText: 'Gateway Timeout' });
    expect((await res).length).toBeGreaterThan(0);
    expect(tracker.mocked()[0].reason).toBe('service-down');
  });

  it('auto: inne błędy (np. 422) nie są maskowane', async () => {
    setup('auto');
    const res = firstValueFrom(http.post('/api/v1/cart/items', {}));
    backend.expectOne('/api/v1/cart/items').flush({ title: 'Błąd', status: 422 }, { status: 422, statusText: 'Unprocessable' });
    await expect(res).rejects.toBeInstanceOf(HttpErrorResponse);
  });

  it('mock: nie wywołuje backendu, a błędy handlera mają format RFC 7807', async () => {
    setup('mock');
    const err = await firstValueFrom(http.get('/api/v1/offers/nie-istnieje')).catch((e: HttpErrorResponse) => e);
    expect(err).toBeInstanceOf(HttpErrorResponse);
    expect((err as HttpErrorResponse).status).toBe(404);
    expect((err as HttpErrorResponse).error.detail).toContain('nie istnieje');
    backend.expectNone('/api/v1/offers/nie-istnieje');
  });

  it('mock: mutacje zmieniają stan (koszyk)', async () => {
    setup('mock');
    await firstValueFrom(http.post('/api/v1/cart/items', { offerId: 'of-wiertarka', quantity: 2 }));
    const cart = await firstValueFrom(http.get<{ itemsCount: number }>('/api/v1/cart'));
    expect(cart.itemsCount).toBe(2);
  });

  it('live: 501 trafia do aplikacji bez zmian', async () => {
    setup('live');
    const res = firstValueFrom(http.get('/api/v1/offers/abc'));
    backend.expectOne('/api/v1/offers/abc').flush(null, NOT_IMPLEMENTED);
    await expect(res).rejects.toMatchObject({ status: 501 });
  });
});
