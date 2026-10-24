import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { authInterceptor } from './auth.interceptor';
import { AuthStore } from './auth.store';

describe('authInterceptor', () => {
  let http: HttpClient;
  let backend: HttpTestingController;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideRouter([{ path: 'logowanie', children: [] }]), provideHttpClient(withInterceptors([authInterceptor])), provideHttpClientTesting()],
    });
    TestBed.inject(AuthStore).setTokens({ accessToken: 'wygasly', refreshToken: 'r1', expiresIn: 900 });
    http = TestBed.inject(HttpClient);
    backend = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    backend.verify();
    localStorage.clear();
  });

  it('dołącza token do zwykłych wywołań API', () => {
    void firstValueFrom(http.get('/api/v1/users/me'));
    expect(backend.expectOne('/api/v1/users/me').request.headers.get('Authorization')).toBe('Bearer wygasly');
  });

  it('nie dołącza tokenu do publicznych wywołań identity (login, refresh)', () => {
    void firstValueFrom(http.post('/api/v1/auth/refresh', { refreshToken: 'r1' }));
    void firstValueFrom(http.post('/api/v1/auth/login', {}));
    expect(backend.expectOne('/api/v1/auth/refresh').request.headers.has('Authorization')).toBe(false);
    expect(backend.expectOne('/api/v1/auth/login').request.headers.has('Authorization')).toBe(false);
  });

  it('wylogowanie wysyła token (kończy bieżącą sesję)', () => {
    void firstValueFrom(http.post('/api/v1/auth/logout', null));
    expect(backend.expectOne('/api/v1/auth/logout').request.headers.get('Authorization')).toBe('Bearer wygasly');
  });

  it('przy 401 odnawia token bez nagłówka Authorization i powtarza żądanie', async () => {
    const me = firstValueFrom(http.get<{ id: string }>('/api/v1/users/me'));
    backend.expectOne('/api/v1/users/me').flush(null, { status: 401, statusText: 'Unauthorized' });

    const refresh = backend.expectOne('/api/v1/auth/refresh');
    expect(refresh.request.headers.has('Authorization')).toBe(false);
    expect(refresh.request.body).toEqual({ refreshToken: 'r1' });
    refresh.flush({ accessToken: 'nowy', refreshToken: 'r2', expiresIn: 900 });

    const retried = backend.expectOne('/api/v1/users/me');
    expect(retried.request.headers.get('Authorization')).toBe('Bearer nowy');
    retried.flush({ id: 'u1' });
    expect((await me).id).toBe('u1');
    expect(TestBed.inject(AuthStore).refreshTokenValue()).toBe('r2');
  });

  it('gdy odświeżenie się nie uda, bo inna karta już zrotowała token, przejmuje jej tokeny zamiast wylogować', async () => {
    const me = firstValueFrom(http.get<{ id: string }>('/api/v1/users/me'));
    backend.expectOne('/api/v1/users/me').flush(null, { status: 401, statusText: 'Unauthorized' });

    // Druga karta w tym czasie odświeżyła sesję i zapisała nowe tokeny we wspólnym localStorage.
    localStorage.setItem('rynek.auth', JSON.stringify({ accessToken: 'z-innej-karty', refreshToken: 'r2', expiresIn: 900 }));
    backend.expectOne('/api/v1/auth/refresh').flush(null, { status: 401, statusText: 'Unauthorized' });

    const retried = backend.expectOne('/api/v1/users/me');
    expect(retried.request.headers.get('Authorization')).toBe('Bearer z-innej-karty');
    retried.flush({ id: 'u1' });
    expect((await me).id).toBe('u1');
    expect(TestBed.inject(AuthStore).isLoggedIn()).toBe(true);
  });

  it('gdy odświeżenie się nie uda, a innych tokenów nie ma, czyści sesję', async () => {
    const me = firstValueFrom(http.get('/api/v1/users/me'));
    backend.expectOne('/api/v1/users/me').flush(null, { status: 401, statusText: 'Unauthorized' });
    backend.expectOne('/api/v1/auth/refresh').flush(null, { status: 401, statusText: 'Unauthorized' });
    await expect(me).rejects.toBeTruthy();
    expect(TestBed.inject(AuthStore).isLoggedIn()).toBe(false);
  });
});
