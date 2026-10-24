import { Injectable } from '@angular/core';
import type { Observable } from 'rxjs';
import { ApiClient, enc, query } from './api-base';
import type { AnalyticsOverview, AnalyticsRange, ClientEvent, Id, OfferFunnel, TimeseriesPoint, TopOffer } from './models';

/** analytics-service (:8096) — zdarzenia klienta i statystyki sprzedawcy. */
@Injectable({ providedIn: 'root' })
export class AnalyticsApi extends ApiClient {
  recordEvents(events: ClientEvent[]): Observable<void> {
    return this.http.post<void>(this.url('/analytics/events'), { events });
  }

  getOverview(range: AnalyticsRange): Observable<AnalyticsOverview> {
    return this.http.get<AnalyticsOverview>(this.url('/seller/analytics/overview'), { params: query({ range }) });
  }

  getTimeseries(metric: string, range: AnalyticsRange): Observable<TimeseriesPoint[]> {
    return this.http.get<TimeseriesPoint[]>(this.url('/seller/analytics/timeseries'), { params: query({ metric, range }) });
  }

  getTopOffers(range: AnalyticsRange): Observable<TopOffer[]> {
    return this.http.get<TopOffer[]>(this.url('/seller/analytics/top-offers'), { params: query({ range }) });
  }

  getOfferStats(offerId: Id): Observable<OfferFunnel> {
    return this.http.get<OfferFunnel>(this.url(`/seller/analytics/offers/${enc(offerId)}`));
  }
}
