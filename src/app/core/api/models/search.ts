import type { Id, OfferCondition, OfferType } from './common';
import type { OfferCard } from './catalog';

export interface SearchFilters {
  q?: string;
  category?: string;
  type?: OfferType;
  priceMin?: number;
  priceMax?: number;
  city?: string;
  radiusKm?: number;
  condition?: OfferCondition;
  minRating?: number;
  hasVideo?: boolean;
  sort?: 'relevance' | 'newest' | 'price_asc' | 'price_desc';
  cursor?: string | null;
}

export interface FacetValue {
  value: string;
  count: number;
}

export interface SearchResult {
  items: OfferCard[];
  nextCursor: string | null;
  total: number;
  facets: Record<string, FacetValue[]>;
}

export interface ChannelHit {
  id: Id;
  handle: string;
  name: string;
  followersCount: number;
  verified: boolean;
}

export interface LocationHit {
  city: string;
  region: string;
}

export interface SavedSearch {
  id: Id;
  label: string;
  filters: SearchFilters;
  notify: boolean;
}
