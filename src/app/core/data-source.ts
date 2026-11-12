import { computed, Injectable, signal } from '@angular/core';

export type MockReason = 'mock-mode' | 'not-implemented' | 'service-down' | 'sample-id';

export interface MockedCall {
  /** Np. „GET /api/v1/offers/{offerId}”. */
  endpoint: string;
  service: string;
  reason: MockReason;
}

/**
 * Rejestr wywołań obsłużonych przez mock na bieżącym ekranie (czyszczony przy nawigacji).
 * Zasila plakietkę „Dane przykładowe”, więc od razu widać, która funkcja nie ma jeszcze backendu.
 */
@Injectable({ providedIn: 'root' })
export class DataSourceTracker {
  private readonly calls = signal<ReadonlyMap<string, MockedCall>>(new Map());
  readonly mocked = computed(() => [...this.calls().values()]);
  readonly count = computed(() => this.calls().size);
  readonly services = computed(() => [...new Set(this.mocked().map((c) => c.service))].sort());

  record(call: MockedCall): void {
    if (this.calls().has(call.endpoint)) return;
    this.calls.update((m) => new Map(m).set(call.endpoint, call));
  }

  reset(): void {
    if (this.calls().size) this.calls.set(new Map());
  }
}
