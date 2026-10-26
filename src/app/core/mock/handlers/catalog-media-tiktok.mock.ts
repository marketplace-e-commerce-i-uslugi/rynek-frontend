import type { CursorPage, MyOffer, Offer, OfferDraftRequest, QualityScore, Video } from '../../api/models';
import { pln } from '../../format/format';
import { toCard } from '../mock-db';
import { MockHttpError, route } from '../mock-registry';

const page = <T>(items: T[]): CursorPage<T> => ({ items, nextCursor: null });

/** Pola kreatora zapisywane jednym żądaniem (stock, media, service), jak w catalog-service. */
function applyDraft(offer: Offer, body: OfferDraftRequest | undefined): void {
  const { stock, media, service, ...fields } = body ?? {};
  Object.assign(offer, fields);
  if (stock !== undefined) offer.stock = stock;
  if (media) Object.assign(offer, { photos: media.photoMediaIds.map((mediaId) => ({ mediaId, url: '', altText: null })), videoId: media.videoId ?? null });
  if (service) Object.assign(offer, { service, price: service.priceFrom, priceUnit: service.unit });
}

function myOffer(o: Offer): MyOffer {
  return { id: o.id, title: o.title || 'Szkic bez tytułu', status: o.status, price: o.price, priceUnit: o.priceUnit, stock: o.stock, views: 0, type: o.type, thumbnailUrl: o.photoUrls[0] ?? null, tone: o.tone };
}

export const CATALOG_MOCKS = [
  route('catalog', 'GET', '/api/v1/categories', ({ db }) => db.categories),
  route('catalog', 'GET', '/api/v1/categories/{categoryId}/attributes', () => [
    { key: 'brand', label: 'Marka', type: 'text', required: true },
    { key: 'model', label: 'Model', type: 'text', required: false },
    { key: 'warranty', label: 'Gwarancja', type: 'select', options: ['Brak', '12 miesięcy', '24 miesiące'], required: false },
  ]),
  route('catalog', 'POST', '/api/v1/offers', ({ db, body }) => {
    const owner = db.channels.find((c) => c.id === db.user.channelId) ?? db.channels[0];
    const offer: Offer = {
      id: db.nextId('of'), status: 'DRAFT', type: body?.type ?? 'PRODUCT', title: body?.title ?? '', price: body?.price ?? pln(0),
      condition: body?.condition ?? 'Nowy', description: body?.description ?? '', categoryId: body?.categoryId ?? 'cat-el', categoryPath: [],
      params: [], tags: [], photoUrls: [], photos: [], questionsCount: 0, createdAt: new Date().toISOString(), tone: 1, placeholder: 'Nowa oferta',
      location: db.preferences.location ?? 'Warszawa', rating: owner.rating,
      channel: { id: owner.id, handle: owner.handle, name: owner.name, verified: owner.verified },
    };
    applyDraft(offer, body);
    db.offers = [...db.offers, offer];
    db.myOffers = [myOffer(offer), ...db.myOffers];
    return offer;
  }),
  route('catalog', 'GET', '/api/v1/offers/{offerId}', ({ db, params }) => {
    const offer = db.offerById(params['offerId']);
    if (!offer) throw new MockHttpError(404, 'Ta oferta nie istnieje lub została usunięta.');
    return offer;
  }),
  route('catalog', 'PATCH', '/api/v1/offers/{offerId}', ({ db, params, body }) => {
    const offer = db.offerById(params['offerId']);
    if (!offer) throw new MockHttpError(404, 'Ta oferta nie istnieje.');
    applyDraft(offer, body);
    db.myOffers = db.myOffers.map((m) => (m.id === offer.id ? myOffer(offer) : m));
    return offer;
  }),
  route('catalog', 'PUT', '/api/v1/offers/{offerId}/media', ({ db, params, body }) => {
    const offer = db.offerById(params['offerId']);
    if (offer && body) applyDraft(offer, { media: body });
    return offer;
  }),
  route('catalog', 'PUT', '/api/v1/offers/{offerId}/service-details', ({ db, params, body }) => {
    const offer = db.offerById(params['offerId']);
    if (offer) Object.assign(offer, { service: body, price: body?.priceFrom ?? offer.price, priceUnit: body?.unit ?? null });
    return offer;
  }),
  route('catalog', 'PATCH', '/api/v1/offers/{offerId}/stock', ({ db, params, body }) => {
    db.myOffers = db.myOffers.map((m) => (m.id === params['offerId'] ? { ...m, stock: body?.stock ?? m.stock } : m));
    return undefined;
  }),
  route('catalog', 'GET', '/api/v1/offers/{offerId}/quality-score', ({ db, params }): QualityScore => {
    const offer = db.offerById(params['offerId']);
    const hints: string[] = [];
    if (!offer?.videoId) hints.push('Dodaj film 16:9 — oferty z filmem są lepiej widoczne w feedzie.');
    hints.push('Dodaj Short 9:16, aby zwiększyć zasięg.');
    if ((offer?.description ?? '').length < 80) hints.push('Rozbuduj opis: stan, wyposażenie, dostawa.');
    return { level: hints.length > 2 ? 'słaba' : hints.length > 1 ? 'dobra' : 'bardzo dobra', score: Math.max(30, 100 - hints.length * 20), hints };
  }),
  route('catalog', 'POST', '/api/v1/offers/{offerId}/publish', ({ db, params }) => {
    const offer = db.offerById(params['offerId']);
    if (!offer) throw new MockHttpError(404, 'Ta oferta nie istnieje.');
    if (!offer.title) throw new MockHttpError(422, 'Uzupełnij tytuł przed publikacją.');
    offer.status = 'PUBLISHED';
    db.myOffers = db.myOffers.map((m) => (m.id === offer.id ? { ...m, status: 'PUBLISHED' } : m));
    return offer;
  }),
  route('catalog', 'POST', '/api/v1/offers/{offerId}/unpublish', ({ db, params }) => {
    const offer = db.offerById(params['offerId']);
    if (offer) offer.status = 'PAUSED';
    db.myOffers = db.myOffers.map((m) => (m.id === params['offerId'] ? { ...m, status: 'PAUSED' } : m));
    return offer;
  }),
  route('catalog', 'POST', '/api/v1/offers/{offerId}/duplicate', ({ db, params }) => {
    const source = db.offerById(params['offerId']) ?? db.offers[0];
    const copy: Offer = { ...structuredClone(source), id: db.nextId('of'), status: 'DRAFT', title: `${source.title} (kopia)` };
    db.offers = [...db.offers, copy];
    db.myOffers = [myOffer(copy), ...db.myOffers];
    return copy;
  }),
  route('catalog', 'DELETE', '/api/v1/offers/{offerId}', ({ db, params }) => {
    db.myOffers = db.myOffers.filter((m) => m.id !== params['offerId']);
    db.offers = db.offers.filter((o) => o.id !== params['offerId']);
    return undefined;
  }),
  route('catalog', 'GET', '/api/v1/offers/mine', ({ db, query }) => {
    const status = query.get('status');
    return page(status ? db.myOffers.filter((m) => m.status === status) : db.myOffers);
  }),
  route('catalog', 'GET', '/api/v1/offers', ({ db, query }) => {
    const channelId = query.get('channelId');
    const items = db.cards((o) => !channelId || o.channel.id === channelId || channelId === 'ch-em');
    const sort = query.get('sort');
    if (sort === 'cheapest') items.sort((a, b) => a.price.amount - b.price.amount);
    if (sort === 'popular') items.sort((a, b) => b.rating.count - a.rating.count);
    return page(items);
  }),
  route('catalog', 'GET', '/api/v1/offers/batch', ({ db, query }) => {
    const ids = (query.get('ids') ?? '').split(',');
    return db.offers.filter((o) => ids.includes(o.id)).map(toCard);
  }),
];

export const MEDIA_MOCKS = [
  route('media', 'POST', '/api/v1/media/uploads', ({ db }) => {
    const id = db.nextId('media');
    return { uploadId: `up-${id}`, mediaId: id, uploadUrl: '', expiresAt: new Date(Date.now() + 900_000).toISOString() };
  }),
  route('media', 'POST', '/api/v1/media/uploads/{uploadId}/complete', ({ params }) => ({
    id: params['uploadId'].replace(/^up-/, ''), purpose: 'OFFER_PHOTO', status: 'READY', url: '', variants: {}, altText: null,
  })),
  route('media', 'GET', '/api/v1/media/{mediaId}', ({ params }) => ({ id: params['mediaId'], purpose: 'OFFER_PHOTO', status: 'READY', url: '', variants: {}, altText: null })),
  route('media', 'PATCH', '/api/v1/media/{mediaId}', ({ params, body }) => ({ id: params['mediaId'], purpose: 'OFFER_PHOTO', status: 'READY', url: '', variants: {}, altText: body?.altText ?? null })),
  route('media', 'DELETE', '/api/v1/media/{mediaId}', () => undefined),
];

export const TIKTOK_MOCKS = [
  // Prawdziwy backend zwraca adres autoryzacji TikTok, a połączenie kończy GET /tiktok/callback.
  // Mock nie ma przekierowania OAuth, więc od razu symuluje połączone konto i zwraca pusty adres.
  route('tiktok-integration', 'GET', '/api/v1/tiktok/connect/url', ({ db }) => {
    db.tiktok = { connected: true, displayName: '@elektromarket', scopes: ['user.info.basic', 'video.list'], expiresAt: new Date(Date.now() + 86_400_000).toISOString(), lastSyncAt: new Date().toISOString() };
    return { url: '' };
  }),
  route('tiktok-integration', 'GET', '/api/v1/tiktok/connection', ({ db }) => db.tiktok),
  route('tiktok-integration', 'DELETE', '/api/v1/tiktok/connection', ({ db }) => {
    db.tiktok = { connected: false, scopes: [], displayName: null, expiresAt: null, lastSyncAt: null };
    return undefined;
  }),
  route('tiktok-integration', 'POST', '/api/v1/tiktok/sync', ({ db }) => {
    db.tiktok = { ...db.tiktok, lastSyncAt: new Date().toISOString() };
    return undefined;
  }),
  route('tiktok-integration', 'GET', '/api/v1/tiktok/me/videos', ({ db }) => {
    if (!db.tiktok.connected) throw new MockHttpError(409, 'Połącz konto TikTok, aby wybrać film.');
    return page(db.tiktokVideos);
  }),
  route('tiktok-integration', 'POST', '/api/v1/tiktok/me/videos/{externalVideoId}/attach', ({ db, params, body }) => {
    const ext = db.tiktokVideos.find((v) => v.externalVideoId === params['externalVideoId']);
    const video: Video = { id: db.nextId('vid'), title: ext?.title ?? 'Film z TikToka', durationSec: ext?.durationSec ?? 30, vertical: ext?.vertical ?? false, viewCount: ext?.viewCount ?? 0, captions: true, offerId: body?.offerId ?? null, tone: 2 };
    db.videos = [...db.videos, video];
    const offer = body?.offerId ? db.offerById(body.offerId) : undefined;
    if (offer) Object.assign(offer, { videoId: video.id, videoDurationSec: video.durationSec });
    return video;
  }),
  route('tiktok-integration', 'POST', '/api/v1/tiktok/posts', ({ db }) => ({ publishId: db.nextId('pub'), status: 'PRIVATE_ONLY' })),
  route('tiktok-integration', 'GET', '/api/v1/tiktok/posts/{publishId}/status', ({ params }) => ({ publishId: params['publishId'], status: 'PRIVATE_ONLY' })),
  route('tiktok-integration', 'POST', '/api/v1/videos/by-link', ({ db, body }) => {
    if (!/tiktok\.com\//.test(body?.link ?? '')) throw new MockHttpError(422, 'Wklej link do filmu z tiktok.com.');
    const video: Video = { id: db.nextId('vid'), title: 'Film z linku', durationSec: 35, vertical: true, viewCount: 0, captions: false, offerId: body?.offerId ?? null, tone: 3 };
    db.videos = [...db.videos, video];
    return video;
  }),
  route('tiktok-integration', 'GET', '/api/v1/videos/{videoId}', ({ db, params }) => {
    const video = db.videos.find((v) => v.id === params['videoId']);
    if (!video) throw new MockHttpError(404, 'Film nie jest już dostępny.');
    return video;
  }),
  route('tiktok-integration', 'GET', '/api/v1/videos/shorts', ({ db }) => page(db.videos.filter((v) => v.vertical))),
  route('tiktok-integration', 'GET', '/api/v1/offers/{offerId}/video', ({ db, params }) => {
    const video = db.videos.find((v) => v.offerId === params['offerId'] && !v.vertical);
    if (!video) throw new MockHttpError(404, 'Ta oferta nie ma filmu.');
    return video;
  }),
  route('tiktok-integration', 'GET', '/api/v1/channels/{channelId}/videos', ({ db, params }) =>
    page(db.videos.filter((v) => v.channel?.id === params['channelId'] || params['channelId'] === db.user.channelId && v.channel?.id === 'ch-em')),
  ),
];
