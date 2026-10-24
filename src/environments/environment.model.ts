export type ApiMode = 'auto' | 'mock' | 'live';

export interface Environment {
  production: boolean;
  apiMode: ApiMode;
  /** Prefiks REST — wspólny dla wszystkich mikroserwisów za api-gateway. */
  apiBaseUrl: string;
  /** Ścieżka WebSocket/STOMP chat-service (przez gateway). */
  wsUrl: string;
  /** Sztuczne opóźnienie odpowiedzi mocka, żeby widać było stany ładowania. */
  mockLatencyMs: number;
}
