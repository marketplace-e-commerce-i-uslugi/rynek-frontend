import type { Id, Money } from './common';

export type AnalyticsRange = '7d' | '30d' | 'quarter';

export interface Kpi {
  key: 'views' | 'videoViews' | 'orders' | 'revenue';
  label: string;
  value: number;
  /** Zmiana procentowa względem poprzedniego okresu. */
  change: number;
  money?: Money;
}

export interface AnalyticsOverview {
  range: AnalyticsRange;
  kpis: Kpi[];
}

export interface TimeseriesPoint {
  label: string;
  current: number;
  previous: number;
}

export interface TopOffer {
  offerId: Id;
  title: string;
  views: number;
}

export interface OfferFunnel {
  offerId: Id;
  title: string;
  views: number;
  detailViews: number;
  addedToCart: number;
  purchases: number;
}

export interface ClientEvent {
  /** OFFER_IMPRESSION: oferta pojawiła się na liście; OFFER_VIEW: otwarta karta; VIDEO_PLAY: film pokazany; ADD_TO_CART i BUY_NOW_CLICK: etapy zakupu. */
  type: 'OFFER_IMPRESSION' | 'OFFER_VIEW' | 'VIDEO_PLAY' | 'ADD_TO_CART' | 'BUY_NOW_CLICK';
  offerId?: Id;
  at: string;
}
