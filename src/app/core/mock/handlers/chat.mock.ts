import type { Chat, ChatMessage, CursorPage, PriceOffer } from '../../api/models';
import { formatMoney } from '../../format/format';
import { toCard } from '../mock-db';
import { MockHttpError, route } from '../mock-registry';

const page = <T>(items: T[]): CursorPage<T> => ({ items, nextCursor: null });

export const CHAT_MOCKS = [
  route('chat', 'GET', '/api/v1/chats', ({ db, query }) => {
    const role = query.get('role');
    return page([...db.chats].filter((c) => !role || c.role === role).sort((a, b) => b.lastMessageAt.localeCompare(a.lastMessageAt)));
  }),
  route('chat', 'POST', '/api/v1/chats', ({ db, body }) => {
    const offer = db.offerById(body?.offerId);
    if (!offer) throw new MockHttpError(404, 'Ta oferta nie istnieje.');
    const existing = db.chats.find((c) => c.offer?.id === offer.id && c.role === 'buying');
    if (existing) return existing;
    const chat: Chat = {
      id: db.nextId('chat'), role: 'buying', counterpart: { name: offer.channel.name, initials: offer.channel.name.slice(0, 2).toUpperCase(), verified: offer.channel.verified },
      lastMessage: '', lastMessageAt: new Date().toISOString(), unread: 0, offer: toCard(offer), blocked: false, responseTime: 'Odpowiada zwykle w ciągu godziny',
    };
    db.chats = [chat, ...db.chats];
    db.messages[chat.id] = [];
    return chat;
  }),
  route('chat', 'GET', '/api/v1/chats/{chatId}', ({ db, params }) => {
    const chat = db.chats.find((c) => c.id === params['chatId']);
    if (!chat) throw new MockHttpError(404, 'Nie znaleźliśmy tej rozmowy.');
    return chat;
  }),
  route('chat', 'GET', '/api/v1/chats/{chatId}/messages', ({ db, params }) => page(db.messages[params['chatId']] ?? [])),
  route('chat', 'POST', '/api/v1/chats/{chatId}/messages', ({ db, params, body }) => {
    const chat = db.chats.find((c) => c.id === params['chatId']);
    if (!chat) throw new MockHttpError(404, 'Nie znaleźliśmy tej rozmowy.');
    if (chat.blocked) throw new MockHttpError(409, 'Rozmowa jest zablokowana.');
    const text = body?.text ?? '';
    const message: ChatMessage = { id: db.nextId('m'), chatId: chat.id, mine: true, text, sentAt: new Date().toISOString(), status: 'Wysłano' };
    db.messages[chat.id] = [...(db.messages[chat.id] ?? []), message];
    chat.lastMessage = text;
    chat.lastMessageAt = message.sentAt;
    return message;
  }),
  route('chat', 'POST', '/api/v1/chats/{chatId}/read', ({ db, params }) => {
    const chat = db.chats.find((c) => c.id === params['chatId']);
    if (chat) chat.unread = 0;
    return undefined;
  }),
  route('chat', 'POST', '/api/v1/chats/{chatId}/price-offers', ({ db, params, body }) => {
    const priceOffer: PriceOffer = { id: db.nextId('po'), price: body?.price, status: 'PENDING' };
    const message: ChatMessage = { id: db.nextId('m'), chatId: params['chatId'], mine: true, text: `Proponuję cenę ${formatMoney(body?.price)}`, sentAt: new Date().toISOString(), status: 'Wysłano', priceOffer };
    db.messages[params['chatId']] = [...(db.messages[params['chatId']] ?? []), message];
    return priceOffer;
  }),
  route('chat', 'POST', '/api/v1/chats/{chatId}/price-offers/{priceOfferId}/accept', ({ db, params }) => {
    const msg = (db.messages[params['chatId']] ?? []).find((m) => m.priceOffer?.id === params['priceOfferId']);
    if (!msg?.priceOffer) throw new MockHttpError(404, 'Nie znaleźliśmy tej propozycji.');
    msg.priceOffer = { ...msg.priceOffer, status: 'ACCEPTED' };
    return msg.priceOffer;
  }),
  route('chat', 'POST', '/api/v1/chats/{chatId}/price-offers/{priceOfferId}/decline', ({ db, params }) => {
    const msg = (db.messages[params['chatId']] ?? []).find((m) => m.priceOffer?.id === params['priceOfferId']);
    if (!msg?.priceOffer) throw new MockHttpError(404, 'Nie znaleźliśmy tej propozycji.');
    msg.priceOffer = { ...msg.priceOffer, status: 'DECLINED' };
    return msg.priceOffer;
  }),
  route('chat', 'POST', '/api/v1/chats/{chatId}/block', ({ db, params }) => {
    const chat = db.chats.find((c) => c.id === params['chatId']);
    if (chat) chat.blocked = true;
    return undefined;
  }),
  route('chat', 'GET', '/api/v1/chats/quick-replies', ({ query }) =>
    query.get('context') === 'service'
      ? ['Jaki jest najbliższy termin?', 'Czy wycena jest bezpłatna?', 'Zaproponuj cenę']
      : ['Czy nadal aktualne?', 'Zaproponuj cenę', 'Czy możliwy odbiór osobisty?'],
  ),
  route('chat', 'GET', '/api/v1/chats/unread-count', ({ db }) => ({ count: db.chats.reduce((n, c) => n + c.unread, 0) })),
];
