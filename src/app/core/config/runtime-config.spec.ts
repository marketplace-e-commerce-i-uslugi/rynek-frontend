import { TestBed } from '@angular/core/testing';
import { RuntimeConfig } from './runtime-config';

describe('RuntimeConfig', () => {
  afterEach(() => vi.unstubAllGlobals());

  function stubFetch(response: Response | Error): void {
    vi.stubGlobal('fetch', vi.fn(() => (response instanceof Error ? Promise.reject(response) : Promise.resolve(response))));
  }

  function json(body: unknown, init: ResponseInit = {}): Response {
    return new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json' }, ...init });
  }

  it('czyta Client ID Google z /config.json', async () => {
    stubFetch(json({ googleClientId: '  abc.apps.googleusercontent.com ' }));
    const config = TestBed.inject(RuntimeConfig);

    await config.load();

    expect(config.googleClientId).toBe('abc.apps.googleusercontent.com');
  });

  it('pusty Client ID oznacza symulator Google', async () => {
    stubFetch(json({ googleClientId: '' }));
    const config = TestBed.inject(RuntimeConfig);

    await config.load();

    expect(config.googleClientId).toBe('');
  });

  it('serwer deweloperski odpowiada stroną HTML, więc ignorujemy odpowiedź', async () => {
    stubFetch(new Response('<html></html>', { headers: { 'content-type': 'text/html' } }));
    const config = TestBed.inject(RuntimeConfig);

    await config.load();

    expect(config.googleClientId).toBe('');
  });

  it('błąd sieci albo 404 nie przerywa startu aplikacji', async () => {
    const config = TestBed.inject(RuntimeConfig);

    stubFetch(new Error('offline'));
    await expect(config.load()).resolves.toBeUndefined();

    stubFetch(json({}, { status: 404 }));
    await expect(config.load()).resolves.toBeUndefined();
    expect(config.googleClientId).toBe('');
  });

  it('Client ID nie będący tekstem jest ignorowany', async () => {
    stubFetch(json({ googleClientId: 42 }));
    const config = TestBed.inject(RuntimeConfig);

    await config.load();

    expect(config.googleClientId).toBe('');
  });
});
