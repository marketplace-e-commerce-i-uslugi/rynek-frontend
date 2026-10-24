import { Injectable } from '@angular/core';
import type { Observable } from 'rxjs';
import { ApiClient, enc, query } from './api-base';
import type { ChannelHit, Id, LocationHit, SavedSearch, SearchFilters, SearchResult } from './models';

/** search-service (:8087) — wyszukiwarka, filtry, podpowiedzi, zapisane wyszukiwania. */
@Injectable({ providedIn: 'root' })
export class SearchApi extends ApiClient {
  searchOffers(filters: SearchFilters): Observable<SearchResult> {
    return this.http.get<SearchResult>(this.url('/search/offers'), { params: query(filters) });
  }

  suggest(q: string): Observable<string[]> {
    return this.http.get<string[]>(this.url('/search/suggest'), { params: query({ q }) });
  }

  searchChannels(q: string): Observable<ChannelHit[]> {
    return this.http.get<ChannelHit[]>(this.url('/search/channels'), { params: query({ q }) });
  }

  searchLocations(q: string): Observable<LocationHit[]> {
    return this.http.get<LocationHit[]>(this.url('/search/locations'), { params: query({ q }) });
  }

  getHistory(): Observable<string[]> {
    return this.http.get<string[]>(this.url('/search/history'));
  }

  clearHistory(): Observable<void> {
    return this.http.delete<void>(this.url('/search/history'));
  }

  listSavedSearches(): Observable<SavedSearch[]> {
    return this.http.get<SavedSearch[]>(this.url('/search/saved'));
  }

  createSavedSearch(body: Omit<SavedSearch, 'id'>): Observable<SavedSearch> {
    return this.http.post<SavedSearch>(this.url('/search/saved'), body);
  }

  deleteSavedSearch(savedSearchId: Id): Observable<void> {
    return this.http.delete<void>(this.url(`/search/saved/${enc(savedSearchId)}`));
  }
}
