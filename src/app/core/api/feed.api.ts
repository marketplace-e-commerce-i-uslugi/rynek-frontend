import { Injectable } from '@angular/core';
import type { Observable } from 'rxjs';
import { ApiClient, query } from './api-base';
import type { CursorPage, FeedChip, FeedEvent, FeedItem, Id, OfferCard, ShortItem } from './models';

/** feed-service (:8086) — strona główna, Shorts, Obserwowane, „Następne”. */
@Injectable({ providedIn: 'root' })
export class FeedApi extends ApiClient {
  getHomeFeed(chip?: string | null, cursor?: string | null): Observable<CursorPage<FeedItem>> {
    return this.http.get<CursorPage<FeedItem>>(this.url('/feed/home'), { params: query({ chip, cursor }) });
  }

  getChips(): Observable<FeedChip[]> {
    return this.http.get<FeedChip[]>(this.url('/feed/chips'));
  }

  getShortsFeed(cursor?: string | null): Observable<CursorPage<ShortItem>> {
    return this.http.get<CursorPage<ShortItem>>(this.url('/feed/shorts'), { params: query({ cursor }) });
  }

  getFollowingFeed(cursor?: string | null): Observable<CursorPage<FeedItem>> {
    return this.http.get<CursorPage<FeedItem>>(this.url('/feed/following'), { params: query({ cursor }) });
  }

  getRelatedOffers(offerId: Id, cursor?: string | null): Observable<CursorPage<OfferCard>> {
    return this.http.get<CursorPage<OfferCard>>(this.url('/feed/related'), { params: query({ offerId, cursor }) });
  }

  recordEvents(events: FeedEvent[]): Observable<void> {
    return this.http.post<void>(this.url('/feed/events'), { events });
  }
}
