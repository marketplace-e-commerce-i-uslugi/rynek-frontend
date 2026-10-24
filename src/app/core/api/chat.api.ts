import { Injectable } from '@angular/core';
import type { Observable } from 'rxjs';
import { ApiClient, enc, query } from './api-base';
import type { Chat, ChatMessage, ChatRole, ChatSummary, CursorPage, Id, Money, PriceOffer, SendMessageRequest } from './models';

/** chat-service (:8089) — wiadomości (REST; na żywo przez WS /ws/chat, zob. core/realtime). */
@Injectable({ providedIn: 'root' })
export class ChatApi extends ApiClient {
  listChats(role?: ChatRole | null, cursor?: string | null): Observable<CursorPage<ChatSummary>> {
    return this.http.get<CursorPage<ChatSummary>>(this.url('/chats'), { params: query({ role, cursor }) });
  }

  createChat(offerId: Id): Observable<Chat> {
    return this.http.post<Chat>(this.url('/chats'), { offerId });
  }

  getChat(chatId: Id): Observable<Chat> {
    return this.http.get<Chat>(this.url(`/chats/${enc(chatId)}`));
  }

  listMessages(chatId: Id, cursor?: string | null): Observable<CursorPage<ChatMessage>> {
    return this.http.get<CursorPage<ChatMessage>>(this.url(`/chats/${enc(chatId)}/messages`), { params: query({ cursor }) });
  }

  createMessage(chatId: Id, body: SendMessageRequest): Observable<ChatMessage> {
    return this.http.post<ChatMessage>(this.url(`/chats/${enc(chatId)}/messages`), body);
  }

  markAsRead(chatId: Id): Observable<void> {
    return this.http.post<void>(this.url(`/chats/${enc(chatId)}/read`), null);
  }

  createPriceOffer(chatId: Id, price: Money): Observable<PriceOffer> {
    return this.http.post<PriceOffer>(this.url(`/chats/${enc(chatId)}/price-offers`), { price });
  }

  acceptPriceOffer(chatId: Id, priceOfferId: Id): Observable<PriceOffer> {
    return this.http.post<PriceOffer>(this.url(`/chats/${enc(chatId)}/price-offers/${enc(priceOfferId)}/accept`), null);
  }

  declinePriceOffer(chatId: Id, priceOfferId: Id): Observable<PriceOffer> {
    return this.http.post<PriceOffer>(this.url(`/chats/${enc(chatId)}/price-offers/${enc(priceOfferId)}/decline`), null);
  }

  blockParticipant(chatId: Id): Observable<void> {
    return this.http.post<void>(this.url(`/chats/${enc(chatId)}/block`), null);
  }

  getQuickReplies(context?: 'offer' | 'service' | null): Observable<string[]> {
    return this.http.get<string[]>(this.url('/chats/quick-replies'), { params: query({ context }) });
  }

  getUnreadCount(): Observable<{ count: number }> {
    return this.http.get<{ count: number }>(this.url('/chats/unread-count'));
  }
}
