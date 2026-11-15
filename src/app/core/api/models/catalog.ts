import type { ChannelRef, Id, IsoDateTime, Money, OfferCondition, OfferType, RatingSummaryRef } from './common';

export interface Category {
  id: Id;
  name: string;
  children?: Category[];
}

export interface CategoryAttribute {
  key: string;
  label: string;
  type: 'text' | 'number' | 'select';
  options?: string[];
  required: boolean;
}

export type OfferStatus = 'DRAFT' | 'PUBLISHED' | 'PAUSED';

/** Karta oferty w feedzie, wynikach, na kanale (dane zagregowane z catalog, channel, engagement i tiktok). */
export interface OfferCard {
  id: Id;
  type: OfferType;
  title: string;
  price: Money;
  /** Dla usług: cena „od…” z jednostką, np. „m²”, „godz.”. */
  priceUnit?: string | null;
  condition?: OfferCondition | null;
  thumbnailUrl?: string | null;
  /** Kolor zastępczy miniatury (media-1…4), gdy brak zdjęcia. */
  tone: 1 | 2 | 3 | 4;
  placeholder: string;
  videoDurationSec?: number | null;
  channel: ChannelRef;
  rating: RatingSummaryRef;
  location: string;
  nextSlot?: IsoDateTime | null;
}

export interface OfferParam {
  label: string;
  value: string;
}

export interface Offer extends OfferCard {
  status: OfferStatus;
  description: string;
  categoryId: Id;
  categoryPath: string[];
  params: OfferParam[];
  tags: string[];
  stock?: number | null;
  photoUrls: string[];
  /** Te same zdjęcia co photoUrls, w tej samej kolejności, z mediaId (kreator) i tekstem alternatywnym. */
  photos: OfferPhoto[];
  videoId?: Id | null;
  delivery?: { fromPrice: Money; eta: string } | null;
  service?: ServiceDetails | null;
  questionsCount: number;
  /** Czy zalogowany oglądający polubił ofertę; brak dla gościa. */
  liked?: boolean | null;
  createdAt: IsoDateTime;
}

export interface OfferPhoto {
  mediaId: Id;
  url: string;
  altText: string | null;
}

export interface ServiceDetails {
  priceFrom: Money;
  unit: string;
  area: string;
  durationMin: number;
  depositPercent: number;
}

export interface OfferDraftRequest {
  type?: OfferType;
  title?: string;
  categoryId?: Id;
  price?: Money;
  condition?: OfferCondition;
  description?: string;
  params?: OfferParam[];
  /** Pola z PATCH /stock, PUT /media i PUT /service-details zapisane w tej samej transakcji (kreator). */
  stock?: number;
  media?: OfferMediaRequest;
  service?: ServiceDetails;
}

export interface OfferMediaRequest {
  photoMediaIds: Id[];
  videoId?: Id | null;
}

export interface QualityScore {
  level: 'słaba' | 'dobra' | 'bardzo dobra';
  score: number;
  hints: string[];
}

export interface MyOffer {
  id: Id;
  title: string;
  status: OfferStatus;
  price: Money;
  /** Dla usług: jednostka ceny „od…”. */
  priceUnit?: string | null;
  stock?: number | null;
  views: number;
  type: OfferType;
  /** Pierwsze zdjęcie oferty. */
  thumbnailUrl?: string | null;
  tone: 1 | 2 | 3 | 4;
  /** Zablokowana przez moderatora: wstrzymana i bez możliwości ponownej publikacji. */
  blocked?: boolean;
}
