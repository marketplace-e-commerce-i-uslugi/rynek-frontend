import type { Environment } from './environment.model';

export const environment: Environment = {
  production: true,
  apiMode: 'live',
  apiBaseUrl: '/api/v1',
  wsUrl: '/ws/chat',
  mockLatencyMs: 0,
};
