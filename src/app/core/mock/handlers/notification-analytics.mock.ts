import type { AnalyticsOverview, AnalyticsRange, CursorPage, TimeseriesPoint } from '../../api/models';
import { pln } from '../../format/format';
import { route } from '../mock-registry';

const page = <T>(items: T[]): CursorPage<T> => ({ items, nextCursor: null });

const RANGE_FACTOR: Record<AnalyticsRange, number> = { '7d': 0.25, '30d': 1, quarter: 3 };

export const NOTIFICATION_MOCKS = [
  route('notification', 'POST', '/api/v1/notifications/devices', ({ db, body }) => ({ id: db.nextId('dev'), platform: body?.platform ?? 'WEB' })),
  route('notification', 'DELETE', '/api/v1/notifications/devices/{deviceId}', () => undefined),
  route('notification', 'GET', '/api/v1/notifications', ({ db }) => page(db.notifications)),
  route('notification', 'POST', '/api/v1/notifications/{notificationId}/read', ({ db, params }) => {
    db.notifications = db.notifications.map((n) => (n.id === params['notificationId'] ? { ...n, read: true } : n));
    return undefined;
  }),
  route('notification', 'POST', '/api/v1/notifications/read-all', ({ db }) => {
    db.notifications = db.notifications.map((n) => ({ ...n, read: true }));
    return undefined;
  }),
  route('notification', 'GET', '/api/v1/notifications/settings', ({ db }) => db.notificationSettings),
  route('notification', 'PUT', '/api/v1/notifications/settings', ({ db, body }) => (db.notificationSettings = body)),
];

export const ANALYTICS_MOCKS = [
  route('analytics', 'POST', '/api/v1/analytics/events', () => undefined),
  route('analytics', 'GET', '/api/v1/seller/analytics/overview', ({ query }): AnalyticsOverview => {
    const range = (query.get('range') ?? '30d') as AnalyticsRange;
    const f = RANGE_FACTOR[range] ?? 1;
    return {
      range,
      kpis: [
        { key: 'views', label: 'Wyświetlenia', value: Math.round(18_420 * f), change: 12 },
        { key: 'videoViews', label: 'Obejrzenia filmów', value: Math.round(6_910 * f), change: 21 },
        { key: 'orders', label: 'Zamówienia', value: Math.round(142 * f), change: -3 },
        { key: 'revenue', label: 'Przychód (towary)', value: Math.round(41_870 * f), change: 5, money: pln(Math.round(4_187_000 * f)) },
      ],
    };
  }),
  route('analytics', 'GET', '/api/v1/seller/analytics/timeseries', (): TimeseriesPoint[] => {
    const current = [66, 80, 74, 90, 84, 100];
    const previous = [40, 55, 48, 62, 58, 70];
    return current.map((c, i) => ({ label: `T${i + 1}`, current: c * 30, previous: previous[i] * 30 }));
  }),
  route('analytics', 'GET', '/api/v1/seller/analytics/top-offers', () => [
    { offerId: 'of-wiertarka', title: 'Wiertarka Bosch 18V', views: 4200 },
    { offerId: 'of-kosiarka', title: 'Kosiarka Makita 36V', views: 3100 },
    { offerId: 'of-szkic', title: 'Szlifierka kątowa 125 mm', views: 2400 },
  ]),
  route('analytics', 'GET', '/api/v1/seller/analytics/offers/{offerId}', ({ db, params }) => ({
    offerId: params['offerId'], title: db.offerById(params['offerId'])?.title ?? 'Oferta', views: 4200, detailViews: 1650, addedToCart: 310, purchases: 96,
  })),
];
