import type { Id } from './common';
import type { OfferCard } from './catalog';
import type { Video } from './video';

export interface FeedChip {
  id: string;
  label: string;
}

export interface FeedItem {
  kind: 'offer';
  offer: OfferCard;
}

/** Short w strumieniu: film pionowy + powiązana oferta (bez oferty — brak przycisku „Kup teraz”). */
export interface ShortItem {
  video: Video;
  offer?: OfferCard | null;
}

export type FeedEventType = 'VIEW' | 'TAP' | 'WATCH_TIME' | 'NOT_INTERESTED';

export interface FeedEvent {
  type: FeedEventType;
  offerId?: Id;
  videoId?: Id;
  valueMs?: number;
}
