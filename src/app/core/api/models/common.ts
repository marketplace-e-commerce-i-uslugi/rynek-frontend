/**
 * Wspólne typy kontraktów (§1 dokumentu architektury).
 * Typy w core/api/models to szkice — propozycja do rynek-contracts, dopóki DTO w Javie nie mają pól.
 */

/** Kwota w groszach + waluta, np. { amount: 38900, currency: 'PLN' } = 389,00 zł. */
export interface Money {
  amount: number;
  currency: 'PLN';
}

/** Paginacja kursorowa: ?cursor=...&limit=20 → { items, nextCursor }. */
export interface CursorPage<T> {
  items: T[];
  nextCursor: string | null;
}

export interface CursorParams {
  cursor?: string | null;
  limit?: number;
}

/** Błąd RFC 7807 (application/problem+json). */
export interface Problem {
  type?: string;
  title: string;
  status: number;
  detail?: string;
  instance?: string;
}

export type Id = string;
export type IsoDateTime = string;

export type Role = 'BUYER' | 'SERVICE_PROVIDER' | 'MERCHANT' | 'ADMIN';
export type OfferType = 'PRODUCT' | 'SERVICE';
export type OfferCondition = 'Nowy' | 'Używany' | 'Poleasingowy' | 'Uszkodzony';
export type ThemePreference = 'light' | 'dark' | 'system';

/** Skrócone dane kanału używane w kartach ofert, czacie i koszyku. */
export interface ChannelRef {
  id: Id;
  handle: string;
  name: string;
  avatarUrl?: string | null;
  verified: boolean;
}

export interface RatingSummaryRef {
  average: number;
  count: number;
}

/** Aktywna sesja konta (urządzenie); `current` to ta, z której patrzysz. */
export interface AuthSession {
  id: Id;
  current: boolean;
  createdAt: IsoDateTime;
}

export interface Address {
  id: Id;
  label?: string;
  fullName: string;
  phone: string;
  street: string;
  postalCode: string;
  city: string;
  isDefault?: boolean;
}
