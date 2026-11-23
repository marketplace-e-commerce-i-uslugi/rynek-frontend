import type { Address, ChannelRef, Id, IsoDateTime, Money } from './common';

/* ---------- cart-service ---------- */

export interface CartItem {
  id: Id;
  offerId: Id;
  title: string;
  unitPrice: Money;
  quantity: number;
  tone: 1 | 2 | 3 | 4;
  placeholder: string;
  thumbnailUrl?: string | null;
  /** false: oferta wstrzymana albo zapas mniejszy niż ilość; pozycja nie liczy się do sumy i nie trafi do zamówienia. */
  available?: boolean;
  /** Sztuki dostępne w ofercie (null = bez limitu). */
  maxQuantity?: number | null;
}

export interface CartSellerGroup {
  channel: ChannelRef;
  items: CartItem[];
  shipping?: { methodId: string; pickupPointId?: string | null } | null;
}

export interface Cart {
  groups: CartSellerGroup[];
  itemsCount: number;
  itemsTotal: Money;
}

export interface CheckoutPreview {
  itemsTotal: Money;
  shippingTotal: Money;
  total: Money;
}

/* ---------- shipping-service ---------- */

export interface ShippingMethod {
  id: string;
  name: string;
  price: Money;
  eta: string;
  needsPickupPoint: boolean;
}

export interface PickupPoint {
  id: string;
  name: string;
  address: string;
  distanceKm: number;
}

export interface Shipment {
  id: Id;
  carrier: string;
  trackingNumber: string;
  orderId?: Id;
  /** Polska etykieta, np. „Etykieta utworzona”, „W sortowni”, „Doręczona”. */
  status?: string;
  /** Strona symulatora przewoźnika (tylko środowisko testowe). */
  simulatorUrl?: string | null;
}

export interface TrackingEvent {
  at: IsoDateTime;
  status: string;
  location?: string;
}

/* ---------- order-service ---------- */

export type OrderStatus = 'Oczekuje na płatność' | 'Do wysłania' | 'W drodze' | 'Zrealizowane' | 'Anulowane';

export interface OrderLine {
  offerId: Id;
  title: string;
  quantity: number;
  unitPrice: Money;
}

export interface Order {
  id: Id;
  number: string;
  status: OrderStatus;
  createdAt: IsoDateTime;
  channel: ChannelRef;
  buyerName: string;
  lines: OrderLine[];
  total: Money;
  shippingAddress?: Address | null;
  shipmentId?: Id | null;
  paymentId?: Id | null;
  reviewed?: boolean;
  itemsTotal?: Money;
  shippingTotal?: Money;
  shipping?: { methodId: string; name: string; pickupPointId?: string | null; pickupPoint?: string | null } | null;
  trackingNumber?: string | null;
  /** Zgłoszenie zwrotu przez kupującego; brak, gdy go nie było. */
  returnRequest?: ReturnRequest | null;
}

export type ReturnStatus = 'Zgłoszony' | 'Odrzucony' | 'Pieniądze zwrócone';

export interface ReturnRequest {
  status: ReturnStatus;
  /** Brak powodu i daty zgłoszenia: zwrot całości z inicjatywy sprzedawcy, bez wniosku kupującego. */
  reason?: string | null;
  requestedAt?: IsoDateTime | null;
  /** Uzasadnienie odrzucenia od sprzedawcy. */
  decision?: string | null;
  decidedAt?: IsoDateTime | null;
}

export interface OrderTimelineEntry {
  status: OrderStatus;
  at: IsoDateTime;
}

export interface CreateOrderRequest {
  source: 'CART' | 'BUY_NOW';
  offerId?: Id;
  quantity?: number;
  addressId: Id;
  /** Tylko BUY_NOW; przy CART dostawa jest wybrana w koszyku. */
  shippingMethodId?: string;
  pickupPointId?: string | null;
  /** Tylko BUY_NOW, jedna sztuka: zaakceptowana w rozmowie propozycja ceny (zużywa się raz). */
  priceOfferId?: Id;
}

/* ---------- payment-service ---------- */

export type PaymentMethodId = 'BLIK' | 'CARD' | 'TRANSFER';

export interface PaymentMethod {
  id: PaymentMethodId;
  name: string;
  description: string;
}

export interface CreatePaymentRequest {
  referenceType: 'ORDER' | 'BOOKING';
  referenceId: Id;
  method: PaymentMethodId;
}

export interface Payment {
  id: Id;
  status: 'PENDING' | 'WAITING_FOR_BLIK' | 'SUCCEEDED' | 'FAILED' | 'REFUNDED';
  amount: Money;
  redirectUrl?: string | null;
  method?: PaymentMethodId;
  orderIds?: Id[];
  /** Powód niepowodzenia, np. „Bank odrzucił kod BLIK 3 razy.”. */
  reason?: string | null;
  /** Zwrócona część kwoty; całość to status REFUNDED. */
  refunded?: Money;
}

export interface Balance {
  available: Money;
  pending: Money;
  /** Prowizja platformy od wartości towarów (albo zaliczki), w procentach. */
  commissionPercent?: number;
}

/** Przychód z zamówienia albo rezerwacji: kwota od kupującego, prowizja i kwota dla sprzedawcy. */
export interface Earning {
  referenceId: Id;
  type: 'ORDER' | 'BOOKING';
  /** Np. „Zamówienie #1078”; brak, gdy serwis zamówień nie odpowiedział. */
  label?: string | null;
  gross: Money;
  commission: Money;
  net: Money;
  released: boolean;
  /** Zwrócono całość: kwoty wynoszą 0. */
  refunded: boolean;
  createdAt: IsoDateTime;
}

export interface Payout {
  id: Id;
  amount: Money;
  createdAt: IsoDateTime;
  status: 'W realizacji' | 'Wypłacono';
}

export interface PayoutAccount {
  holder: string;
  iban: string;
}

/* ---------- booking-service ---------- */

export interface Availability {
  weekly: { day: number; from: string; to: string }[];
  exceptions: { date: string; closed: boolean }[];
  slotMinutes: number;
}

export interface Slot {
  start: IsoDateTime;
  free: boolean;
}

/** „Czeka na zaliczkę”: termin przetrzymany na wpłatę zaliczki (10 min), potem rezerwacja wygasa. */
export type BookingStatus = 'Czeka na zaliczkę' | 'Oczekuje' | 'Potwierdzona' | 'Inny termin' | 'Anulowana' | 'Wykonana';

export interface Booking {
  id: Id;
  offerId: Id;
  offerTitle: string;
  channel: ChannelRef;
  customerName: string;
  start: IsoDateTime;
  address: string;
  notes?: string;
  status: BookingStatus;
  estimatedPrice: Money;
  deposit: Money;
  reviewed?: boolean;
  end?: IsoDateTime;
  /** Termin wybrany przez klienta, gdy usługodawca zaproponował inny (`start` to propozycja). */
  requestedStart?: IsoDateTime | null;
  /** Do kiedy termin czeka na zaliczkę. */
  holdUntil?: IsoDateTime | null;
  cancelReason?: string | null;
  paymentId?: Id | null;
}

export interface CreateBookingRequest {
  offerId: Id;
  start: IsoDateTime;
  address: string;
  notes?: string;
}
