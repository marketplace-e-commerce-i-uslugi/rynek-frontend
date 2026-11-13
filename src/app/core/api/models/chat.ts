import type { Id, IsoDateTime, Money } from './common';
import type { OfferCard } from './catalog';

export type ChatRole = 'buying' | 'selling';

export interface ChatSummary {
  id: Id;
  role: ChatRole;
  counterpart: { name: string; initials: string; verified: boolean };
  lastMessage: string;
  lastMessageAt: IsoDateTime;
  unread: number;
}

export interface Chat extends ChatSummary {
  offer?: OfferCard | null;
  blocked: boolean;
  responseTime?: string | null;
}

export interface ChatMessage {
  id: Id;
  chatId: Id;
  mine: boolean;
  text: string;
  sentAt: IsoDateTime;
  status: 'Wysłano' | 'Przeczytano';
  /** Podpisany, krótko ważny adres załącznika (odświeżenie wątku wystawia nowy). */
  attachmentUrl?: string | null;
  /** Typ załącznika: obraz pokazujemy w dymku, resztę (np. PDF) jako link. */
  attachmentContentType?: string | null;
  priceOffer?: PriceOffer | null;
}

export interface PriceOffer {
  id: Id;
  price: Money;
  status: 'PENDING' | 'ACCEPTED' | 'DECLINED';
}

export interface SendMessageRequest {
  text: string;
  attachmentMediaId?: Id;
}
