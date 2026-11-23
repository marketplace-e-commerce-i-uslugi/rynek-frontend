import { inject, Injectable } from '@angular/core';
import { Apis } from '../api/apis';
import type { ClientEvent, Id } from '../api/models';

type TrackedType = ClientEvent['type'];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Zdarzenia klienta dla statystyk sprzedawcy (analytics-service). Zbiera je i wysyła paczką co ~2 s albo po 20 sztukach, więc lista
 * z kilkunastoma kafelkami to jedno żądanie. {@code once}: to samo zdarzenie tej oferty liczymy raz na sesję strony (np. kafel
 * widoczny przy każdym przewinięciu). Błędy wysyłki są ciche: statystyki nie mogą psuć ekranu.
 */
@Injectable({ providedIn: 'root' })
export class EventTracker {
  private static readonly FLUSH_MS = 2000;
  private static readonly MAX_BATCH = 20;

  private readonly api = inject(Apis);
  private buffer: ClientEvent[] = [];
  private readonly seen = new Set<string>();
  private timer: ReturnType<typeof setTimeout> | null = null;

  track(type: TrackedType, offerId: Id, options: { once?: boolean } = {}): void {
    // Podgląd w kreatorze ma id „podglad”, a nie UUID: backend odrzuciłby całą paczkę (400).
    if (!UUID.test(offerId)) return;
    if (options.once) {
      const key = `${type}:${offerId}`;
      if (this.seen.has(key)) return;
      this.seen.add(key);
    }
    this.buffer.push({ type, offerId, at: new Date().toISOString() });
    if (this.buffer.length >= EventTracker.MAX_BATCH) {
      this.flush();
    } else if (this.timer === null) {
      this.timer = setTimeout(() => this.flush(), EventTracker.FLUSH_MS);
    }
  }

  flush(): void {
    if (this.timer !== null) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    if (!this.buffer.length) return;
    const events = this.buffer;
    this.buffer = [];
    this.api.analytics.recordEvents(events).subscribe({ error: () => undefined });
  }
}
