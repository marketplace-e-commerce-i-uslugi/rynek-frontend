import type { Id, IsoDateTime } from './common';

export interface Question {
  id: Id;
  author: { name: string; initials: string };
  text: string;
  createdAt: IsoDateTime;
  likes: number;
  mine?: boolean;
  answer?: { text: string; createdAt: IsoDateTime } | null;
}

export interface Review {
  id: Id;
  author: { name: string; initials: string };
  rating: number;
  text: string;
  verifiedPurchase: boolean;
  createdAt: IsoDateTime;
  offerTitle?: string;
  reply?: { text: string; createdAt: IsoDateTime } | null;
}

export interface RatingSummary {
  average: number;
  count: number;
  /** Liczba opinii dla 5…1 gwiazdek. */
  distribution: Record<'1' | '2' | '3' | '4' | '5', number>;
}

export interface ReviewRequest {
  rating: number;
  text: string;
}

export interface ReportRequest {
  targetType: 'OFFER' | 'QUESTION' | 'REVIEW' | 'CHAT';
  targetId: Id;
  reason: string;
}
