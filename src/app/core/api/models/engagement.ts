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

export type ReportStatus = 'OPEN' | 'RESOLVED' | 'REJECTED';

/** Podgląd zgłoszonej treści w kolejce moderatora; `available`: treść nadal widoczna w serwisie. */
export interface ReportPreview {
  title: string;
  text?: string | null;
  author?: string | null;
  link?: string | null;
  available: boolean;
}

/** Zgłoszenie w panelu moderacji (admin). `reportsCount`: ile razy zgłoszono tę treść; `contentRemoved`: treść usunięta albo oferta zablokowana. */
export interface AdminReport {
  id: Id;
  targetType: ReportRequest['targetType'];
  targetId: Id;
  reason: string;
  status: ReportStatus;
  createdAt: string;
  reportsCount: number;
  preview: ReportPreview;
  resolvedAt?: string | null;
  contentRemoved: boolean;
  note?: string | null;
}

export interface ReportRequest {
  targetType: 'OFFER' | 'QUESTION' | 'REVIEW' | 'CHAT';
  targetId: Id;
  reason: string;
}
