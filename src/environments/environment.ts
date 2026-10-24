import type { Environment } from './environment.model';

/**
 * Środowisko deweloperskie. Żądania `/api` i `/ws` idą przez proxy (proxy.conf.json) do api-gateway na :8080.
 * apiMode:
 *  - 'auto' — najpierw prawdziwe API; gdy endpoint zwraca 501 albo serwis nie działa, odpowiada mock,
 *  - 'mock' — wyłącznie dane przykładowe,
 *  - 'live' — wyłącznie prawdziwe API (brak mocków).
 */
export const environment: Environment = {
  production: false,
  apiMode: 'auto',
  apiBaseUrl: '/api/v1',
  wsUrl: '/ws/chat',
  mockLatencyMs: 150,
};
