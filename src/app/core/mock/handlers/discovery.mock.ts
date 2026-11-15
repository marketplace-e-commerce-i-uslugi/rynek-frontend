import type { AdminReport, CursorPage, FeedChip, FeedItem, OfferCard, Question, RatingSummary, SearchResult, ShortItem } from '../../api/models';
import { toCard } from '../mock-db';
import { MockHttpError, route } from '../mock-registry';

const page = <T>(items: T[]): CursorPage<T> => ({ items, nextCursor: null });

/** Zgłoszenia w panelu moderacji (mock): stan trzymamy w `db`, żeby rozpatrzone zniknęły z kolejki otwartych. */
function adminReports(db: any): AdminReport[] {
  db.adminReports ??= [
    { id: 'rp-1', targetType: 'OFFER', targetId: 'o-1', reason: 'Wygląda na podróbkę.', status: 'OPEN', createdAt: '2026-11-10T09:00:00Z', reportsCount: 2, preview: { title: 'Zegarek luksusowy 90% taniej', available: true, link: '/oferta/o-1' }, contentRemoved: false },
    { id: 'rp-2', targetType: 'QUESTION', targetId: 'q-1', reason: 'Wulgarne słowa.', status: 'OPEN', createdAt: '2026-11-11T10:30:00Z', reportsCount: 1, preview: { title: 'Pytanie', text: 'Czy to nie jest kradzione?', author: 'Jan K.', link: '/oferta/o-1', available: true }, contentRemoved: false },
  ] satisfies AdminReport[];
  return db.adminReports;
}

function decide(db: any, id: string, status: 'RESOLVED' | 'REJECTED', removed: boolean, note?: string): AdminReport {
  const report = adminReports(db).find((r) => r.id === id);
  if (!report) throw new MockHttpError(404, 'Nie znaleziono zgłoszenia.');
  Object.assign(report, { status, contentRemoved: removed, note: note ?? null, resolvedAt: new Date().toISOString() });
  return report;
}

const CHIPS: FeedChip[] = [
  { id: 'all', label: 'Wszystko' }, { id: 'for-you', label: 'Dla Ciebie' }, { id: 'cat-el', label: 'Elektronika' },
  { id: 'cat-dom', label: 'Dom i ogród' }, { id: 'cat-remonty', label: 'Remonty' }, { id: 'cat-moto', label: 'Motoryzacja' },
  { id: 'services', label: 'Usługi' }, { id: 'deals', label: 'Okazje' }, { id: 'cat-moda', label: 'Moda' },
];

function byChip(chip: string | null) {
  return (o: OfferCard & { categoryId?: string; categoryPath?: string[] }) => {
    if (!chip || chip === 'all' || chip === 'for-you') return true;
    if (chip === 'services') return o.type === 'SERVICE';
    if (chip === 'deals') return o.condition === 'Używany' || o.condition === 'Poleasingowy';
    return o.categoryId?.startsWith(chip) ?? false;
  };
}

export const FEED_MOCKS = [
  route('feed', 'GET', '/api/v1/feed/home', ({ db, query }): CursorPage<FeedItem> => {
    const filter = byChip(query.get('chip'));
    return page(db.offers.filter((o) => o.status === 'PUBLISHED' && filter(o)).map((o) => ({ kind: 'offer', offer: toCard(o) })));
  }),
  route('feed', 'GET', '/api/v1/feed/chips', () => CHIPS),
  route('feed', 'GET', '/api/v1/feed/shorts', ({ db }): CursorPage<ShortItem> =>
    page(db.videos.filter((v) => v.vertical).map((video) => {
      const offer = video.offerId ? db.offerById(video.offerId) : undefined;
      return { video, offer: offer ? toCard(offer) : null };
    })),
  ),
  route('feed', 'GET', '/api/v1/feed/following', ({ db }): CursorPage<FeedItem> =>
    page(db.cards((o) => db.followed.has(o.channel.id)).map((offer) => ({ kind: 'offer', offer }))),
  ),
  route('feed', 'GET', '/api/v1/feed/related', ({ db, query }) => page(db.cards((o) => o.id !== query.get('offerId')).slice(0, 6))),
  route('feed', 'POST', '/api/v1/feed/events', () => undefined),
];

export const SEARCH_MOCKS = [
  route('search', 'GET', '/api/v1/search/offers', ({ db, query }): SearchResult => {
    const q = (query.get('q') ?? '').toLowerCase().trim();
    const type = query.get('type');
    const condition = query.get('condition');
    const min = Number(query.get('priceMin') ?? NaN);
    const max = Number(query.get('priceMax') ?? NaN);
    const minRating = Number(query.get('minRating') ?? NaN);
    const hasVideo = query.get('hasVideo') === 'true';
    const city = (query.get('city') ?? '').toLowerCase();
    if (q && !db.searchHistory.includes(q)) db.searchHistory = [q, ...db.searchHistory].slice(0, 8);
    let items = db.offers.filter((o) =>
      o.status === 'PUBLISHED' &&
      (!q || o.title.toLowerCase().includes(q) || o.categoryPath.join(' ').toLowerCase().includes(q) || q.split(/\s+/).some((w) => w.length > 3 && o.title.toLowerCase().includes(w))) &&
      (!type || o.type === type) &&
      (!condition || o.condition === condition) &&
      (Number.isNaN(min) || o.price.amount >= min * 100) &&
      (Number.isNaN(max) || o.price.amount <= max * 100) &&
      (Number.isNaN(minRating) || o.rating.average >= minRating) &&
      (!hasVideo || !!o.videoId) &&
      (!city || o.location.toLowerCase().includes(city) || o.location === 'Cała Polska'),
    ).map(toCard);
    const sort = query.get('sort');
    if (sort === 'price_asc') items = [...items].sort((a, b) => a.price.amount - b.price.amount);
    if (sort === 'price_desc') items = [...items].sort((a, b) => b.price.amount - a.price.amount);
    const count = (key: (o: OfferCard) => string | null | undefined) =>
      Object.entries(items.reduce<Record<string, number>>((acc, o) => {
        const k = key(o);
        if (k) acc[k] = (acc[k] ?? 0) + 1;
        return acc;
      }, {})).map(([value, c]) => ({ value, count: c }));
    return { items, nextCursor: null, total: items.length, facets: { condition: count((o) => o.condition), type: count((o) => o.type) } };
  }),
  route('search', 'GET', '/api/v1/search/suggest', ({ db, query }) => {
    const q = (query.get('q') ?? '').toLowerCase();
    return [...new Set(db.offers.map((o) => o.title.split(/[,—]/)[0].trim().toLowerCase()))].filter((t) => t.includes(q)).slice(0, 6);
  }),
  route('search', 'GET', '/api/v1/search/channels', ({ db, query }) => {
    const q = (query.get('q') ?? '').toLowerCase();
    return db.channels.filter((c) => c.name.toLowerCase().includes(q)).map((c) => ({ id: c.id, handle: c.handle, name: c.name, followersCount: c.followersCount, verified: c.verified }));
  }),
  route('search', 'GET', '/api/v1/search/locations', ({ query }) => {
    const q = (query.get('q') ?? '').toLowerCase();
    return [
      { city: 'Warszawa', region: 'mazowieckie' }, { city: 'Kraków', region: 'małopolskie' }, { city: 'Wrocław', region: 'dolnośląskie' },
      { city: 'Poznań', region: 'wielkopolskie' }, { city: 'Gdańsk', region: 'pomorskie' }, { city: 'Łódź', region: 'łódzkie' },
    ].filter((l) => l.city.toLowerCase().startsWith(q));
  }),
  route('search', 'GET', '/api/v1/search/history', ({ db }) => db.searchHistory),
  route('search', 'DELETE', '/api/v1/search/history', ({ db }) => void (db.searchHistory = [])),
  route('search', 'GET', '/api/v1/search/saved', ({ db }) => db.savedSearches),
  route('search', 'POST', '/api/v1/search/saved', ({ db, body }) => {
    const saved = { ...body, id: db.nextId('ss') };
    db.savedSearches = [...db.savedSearches, saved];
    return saved;
  }),
  route('search', 'DELETE', '/api/v1/search/saved/{savedSearchId}', ({ db, params }) => {
    db.savedSearches = db.savedSearches.filter((s) => s.id !== params['savedSearchId']);
    return undefined;
  }),
];

function findQuestion(questions: Record<string, Question[]>, id: string): Question | undefined {
  return Object.values(questions).flat().find((q) => q.id === id);
}

export const ENGAGEMENT_MOCKS = [
  route('engagement', 'GET', '/api/v1/offers/{offerId}/questions', ({ db, params, query }) => {
    const list = [...(db.questions[params['offerId']] ?? [])];
    if (query.get('sort') === 'useful') list.sort((a, b) => b.likes - a.likes);
    else list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return page(list);
  }),
  route('engagement', 'POST', '/api/v1/offers/{offerId}/questions', ({ db, params, body }) => {
    if (!body?.text?.trim()) throw new MockHttpError(422, 'Wpisz treść pytania.');
    const question: Question = { id: db.nextId('q'), author: { name: db.user.displayName, initials: db.user.initials }, text: body.text, createdAt: new Date().toISOString(), likes: 0, mine: true, answer: null };
    db.questions[params['offerId']] = [question, ...(db.questions[params['offerId']] ?? [])];
    return question;
  }),
  route('engagement', 'PUT', '/api/v1/offers/{offerId}/like', ({ db, params }) => void db.likedOffers.add(params['offerId'])),
  route('engagement', 'DELETE', '/api/v1/offers/{offerId}/like', ({ db, params }) => void db.likedOffers.delete(params['offerId'])),
  route('engagement', 'POST', '/api/v1/questions/{questionId}/answers', ({ db, params, body }) => {
    const q = findQuestion(db.questions, params['questionId']);
    if (!q) throw new MockHttpError(404, 'Nie znaleźliśmy tego pytania.');
    q.answer = { text: body?.text ?? '', createdAt: new Date().toISOString() };
    return q;
  }),
  route('engagement', 'PATCH', '/api/v1/questions/{questionId}', ({ db, params, body }) => {
    const q = findQuestion(db.questions, params['questionId']);
    if (!q) throw new MockHttpError(404, 'Nie znaleźliśmy tego pytania.');
    q.text = body?.text ?? q.text;
    return q;
  }),
  route('engagement', 'DELETE', '/api/v1/questions/{questionId}', ({ db, params }) => {
    for (const key of Object.keys(db.questions)) db.questions[key] = db.questions[key].filter((q) => q.id !== params['questionId']);
    return undefined;
  }),
  route('engagement', 'PUT', '/api/v1/questions/{questionId}/like', ({ db, params }) => {
    const q = findQuestion(db.questions, params['questionId']);
    if (q) q.likes += 1;
    return undefined;
  }),
  route('engagement', 'GET', '/api/v1/channels/{channelId}/reviews', ({ db, params }) => page(db.reviews[params['channelId']] ?? [])),
  route('engagement', 'GET', '/api/v1/channels/{channelId}/rating-summary', ({ db, params }): RatingSummary => {
    const c = db.channelById(params['channelId']);
    const count = c?.rating.count ?? 0;
    return { average: c?.rating.average ?? 0, count, distribution: { '5': Math.round(count * 0.86), '4': Math.round(count * 0.1), '3': Math.round(count * 0.02), '2': Math.round(count * 0.01), '1': Math.round(count * 0.01) } };
  }),
  route('engagement', 'POST', '/api/v1/orders/{orderId}/review', ({ db, params, body }) => {
    const order = db.myOrders.find((o) => o.id === params['orderId']);
    if (!order) throw new MockHttpError(404, 'Nie znaleźliśmy tego zamówienia.');
    if (order.status !== 'Zrealizowane') throw new MockHttpError(409, 'Opinię wystawisz po odebraniu zamówienia.');
    order.reviewed = true;
    const review = { id: db.nextId('rv'), author: { name: db.user.displayName, initials: db.user.initials }, rating: body?.rating ?? 5, text: body?.text ?? '', verifiedPurchase: true, createdAt: new Date().toISOString(), offerTitle: order.lines[0]?.title, reply: null };
    db.reviews[order.channel.id] = [review, ...(db.reviews[order.channel.id] ?? [])];
    return review;
  }),
  route('engagement', 'POST', '/api/v1/bookings/{bookingId}/review', ({ db, params, body }) => {
    const booking = db.myBookings.find((b) => b.id === params['bookingId']);
    if (!booking) throw new MockHttpError(404, 'Nie znaleźliśmy tej rezerwacji.');
    booking.reviewed = true;
    const review = { id: db.nextId('rv'), author: { name: db.user.displayName, initials: db.user.initials }, rating: body?.rating ?? 5, text: body?.text ?? '', verifiedPurchase: true, createdAt: new Date().toISOString(), offerTitle: booking.offerTitle, reply: null };
    db.reviews[booking.channel.id] = [review, ...(db.reviews[booking.channel.id] ?? [])];
    return review;
  }),
  route('engagement', 'POST', '/api/v1/reviews/{reviewId}/reply', ({ db, params, body }) => {
    const review = Object.values(db.reviews).flat().find((r) => r.id === params['reviewId']);
    if (!review) throw new MockHttpError(404, 'Nie znaleźliśmy tej opinii.');
    review.reply = { text: body?.text ?? '', createdAt: new Date().toISOString() };
    return review;
  }),
  route('engagement', 'POST', '/api/v1/reports', () => undefined),
  route('engagement', 'GET', '/api/v1/admin/reports', ({ db, query }): CursorPage<AdminReport> => {
    const status = query.get('status') ?? 'OPEN';
    const type = query.get('type');
    return page(adminReports(db).filter((r) => r.status === status && (!type || r.targetType === type)));
  }),
  route('engagement', 'POST', '/api/v1/admin/reports/{reportId}/reject', ({ db, params, body }) => decide(db, params['reportId'], 'REJECTED', false, body?.note)),
  route('engagement', 'POST', '/api/v1/admin/reports/{reportId}/resolve', ({ db, params, body }) => decide(db, params['reportId'], 'RESOLVED', !!body?.removeContent, body?.note)),
  route('engagement', 'POST', '/api/v1/admin/offers/{offerId}/unblock', () => undefined),
];
