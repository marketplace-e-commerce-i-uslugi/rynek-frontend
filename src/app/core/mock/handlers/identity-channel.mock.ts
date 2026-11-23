import type { AuthTokens, CursorPage, FollowedChannel, OfferCard } from '../../api/models';
import { initials } from '../../format/format';
import { MockHttpError, route } from '../mock-registry';

const tokens = (): AuthTokens => ({ accessToken: 'mock-access-token', refreshToken: 'mock-refresh-token', expiresIn: 3600 });
const page = <T>(items: T[]): CursorPage<T> => ({ items, nextCursor: null });

export const IDENTITY_MOCKS = [
  route('identity', 'POST', '/api/v1/auth/register', ({ db, body }) => {
    if (!body?.password || String(body.password).length < 8 || String(body.password).length > 72) throw new MockHttpError(422, 'Hasło musi mieć od 8 do 72 znaków.');
    db.user = { ...db.user, displayName: body.displayName || db.user.displayName, initials: initials(body.displayName), email: body.email ?? db.user.email, roles: ['BUYER'], onboarded: false, channelId: null, channelHandle: null };
    return tokens();
  }),
  route('identity', 'POST', '/api/v1/auth/login', ({ body }) => {
    if (!body?.login || !body?.password) throw new MockHttpError(401, 'Nieprawidłowy login lub hasło.');
    return tokens();
  }),
  route('identity', 'POST', '/api/v1/auth/oauth/google', () => tokens()),
  route('identity', 'POST', '/api/v1/auth/refresh', () => tokens()),
  route('identity', 'POST', '/api/v1/auth/logout', () => undefined),
  route('identity', 'GET', '/api/v1/users/me/sessions', () => [
    { id: 's-1', current: true, createdAt: new Date(Date.now() - 3_600_000).toISOString() },
    { id: 's-2', current: false, createdAt: new Date(Date.now() - 3 * 86_400_000).toISOString() },
  ]),
  route('identity', 'POST', '/api/v1/users/me/sessions/logout-others', () => undefined),
  route('identity', 'POST', '/api/v1/auth/password/forgot', () => undefined),
  route('identity', 'POST', '/api/v1/auth/password/reset', ({ body }) => {
    if (!body?.token) throw new MockHttpError(422, 'Link do zmiany hasła wygasł. Poproś o nowy.');
    return undefined;
  }),
  route('identity', 'POST', '/api/v1/auth/phone/verify/request', ({ db, body }) => {
    db.user = { ...db.user, phone: body?.phone ?? db.user.phone };
    return undefined;
  }),
  route('identity', 'POST', '/api/v1/auth/phone/verify/confirm', ({ db, body }) => {
    if (body?.code !== '123456') throw new MockHttpError(422, 'Nieprawidłowy kod. W trybie przykładowym użyj 123456.');
    db.user = { ...db.user, phoneVerified: true };
    return undefined;
  }),
  route('identity', 'GET', '/api/v1/users/me', ({ db }) => db.user),
  route('identity', 'PATCH', '/api/v1/users/me', ({ db, body }) => {
    db.user = { ...db.user, ...body, initials: initials(body?.displayName ?? db.user.displayName) };
    return db.user;
  }),
  route('identity', 'DELETE', '/api/v1/users/me', () => undefined),
  route('identity', 'PUT', '/api/v1/users/me/roles', ({ db, body }) => {
    const roles = body?.roles?.length ? body.roles : ['BUYER'];
    const seller = roles.includes('MERCHANT') || roles.includes('SERVICE_PROVIDER');
    db.user = { ...db.user, roles, onboarded: true, channelId: seller ? (db.user.channelId ?? 'ch-em') : db.user.channelId, channelHandle: seller ? (db.user.channelHandle ?? 'elektromarket') : db.user.channelHandle };
    return db.user;
  }),
  route('identity', 'GET', '/api/v1/users/me/preferences', ({ db }) => db.preferences),
  route('identity', 'PUT', '/api/v1/users/me/preferences', ({ db, body }) => (db.preferences = { ...db.preferences, ...body })),
  route('identity', 'GET', '/api/v1/users/me/addresses', ({ db }) => db.addresses),
  route('identity', 'POST', '/api/v1/users/me/addresses', ({ db, body }) => {
    const address = { ...body, id: db.nextId('addr'), isDefault: db.addresses.length === 0 };
    db.addresses = [...db.addresses, address];
    return address;
  }),
  route('identity', 'PATCH', '/api/v1/users/me/addresses/{addressId}', ({ db, params, body }) => {
    const existing = db.addresses.find((a) => a.id === params['addressId']);
    if (!existing) throw new MockHttpError(404, 'Nie znaleźliśmy tego adresu.');
    const updated = { ...existing, ...body };
    db.addresses = db.addresses.map((a) => (a.id === updated.id ? updated : body?.isDefault ? { ...a, isDefault: false } : a));
    return updated;
  }),
  route('identity', 'DELETE', '/api/v1/users/me/addresses/{addressId}', ({ db, params }) => {
    db.addresses = db.addresses.filter((a) => a.id !== params['addressId']);
    return undefined;
  }),
  route('identity', 'GET', '/api/v1/users/me/saved', ({ db }): CursorPage<OfferCard> => page(db.cards((o) => db.saved.has(o.id)))),
  route('identity', 'GET', '/api/v1/users/me/saved/{offerId}', ({ db, params }) => {
    if (!db.saved.has(params['offerId'])) throw new MockHttpError(404, 'Oferta nie jest zapisana.');
    return undefined;
  }),
  route('identity', 'PUT', '/api/v1/users/me/saved/{offerId}', ({ db, params }) => void db.saved.add(params['offerId'])),
  route('identity', 'DELETE', '/api/v1/users/me/saved/{offerId}', ({ db, params }) => void db.saved.delete(params['offerId'])),
];

export const CHANNEL_MOCKS = [
  route('channel', 'POST', '/api/v1/channels', ({ db, body }) => {
    const channel = { id: db.nextId('ch'), handle: body?.handle ?? 'nowykanal', name: body?.name ?? 'Nowy kanał', description: body?.description ?? '', verified: false, followersCount: 0, offersCount: 0, rating: { average: 0, count: 0 } };
    db.channels = [...db.channels, channel];
    db.user = { ...db.user, channelId: channel.id, channelHandle: channel.handle };
    return channel;
  }),
  route('channel', 'GET', '/api/v1/channels/{channelId}', ({ db, params }) => {
    const c = db.channelById(params['channelId']);
    if (!c) throw new MockHttpError(404, 'Ten kanał nie istnieje. Sprawdź, czy adres jest poprawny.');
    return c;
  }),
  route('channel', 'GET', '/api/v1/channels/by-handle/{handle}', ({ db, params }) => {
    const found = db.channels.find((c) => c.handle === params['handle'].replace(/^@/, ''));
    if (!found) throw new MockHttpError(404, 'Ten kanał nie istnieje. Sprawdź, czy adres jest poprawny.');
    return db.channelById(found.id);
  }),
  route('channel', 'PATCH', '/api/v1/channels/{channelId}', ({ db, params, body }) => {
    db.channels = db.channels.map((c) => (c.id === params['channelId'] ? { ...c, ...body } : c));
    return db.channelById(params['channelId']);
  }),
  route('channel', 'PUT', '/api/v1/channels/{channelId}/avatar', ({ db, params }) => db.channelById(params['channelId'])),
  route('channel', 'PUT', '/api/v1/channels/{channelId}/banner', ({ db, params }) => db.channelById(params['channelId'])),
  route('channel', 'GET', '/api/v1/channels/{channelId}/about', ({ db, params }) => {
    const c = db.channelById(params['channelId']);
    return {
      description: c?.description ?? '', address: 'ul. Handlowa 10, 00-950 Warszawa', openingHours: 'pn.–pt. 8:00–18:00, sob. 9:00–14:00',
      phone: '+48 22 000 00 00', email: 'kontakt@example.pl', joinedAt: '2024-03-01T10:00:00Z',
      company: { companyName: `${c?.name ?? 'Firma'} Sp. z o.o.`, nip: '525-000-00-00', registeredAddress: 'ul. Handlowa 10, Warszawa' },
    };
  }),
  route('channel', 'PUT', '/api/v1/channels/{channelId}/business-details', ({ body }) => body),
  route('channel', 'POST', '/api/v1/channels/{channelId}/verification', ({ db }) => ({ status: (db.verification = 'PENDING') })),
  route('channel', 'GET', '/api/v1/channels/{channelId}/verification', ({ db }) => ({ status: db.verification })),
  route('channel', 'GET', '/api/v1/admin/channel-verifications', () => [
    { channelId: 'ch-1', handle: 'sklep-qa', name: 'Sklep QA', companyName: 'Sklep QA Sp. z o.o.', nip: '5261040828', registeredAddress: 'ul. Handlowa 10, Warszawa', documents: [{ mediaId: 'm-1', url: null, submittedAt: new Date().toISOString() }] },
  ]),
  route('channel', 'POST', '/api/v1/admin/channel-verifications/{channelId}/approve', () => undefined),
  route('channel', 'POST', '/api/v1/admin/channel-verifications/{channelId}/reject', () => undefined),
  route('channel', 'POST', '/api/v1/channels/{channelId}/follow', ({ db, params }) => {
    db.followed.add(params['channelId']);
    db.channels = db.channels.map((c) => (c.id === params['channelId'] ? { ...c, followersCount: c.followersCount + 1 } : c));
    return undefined;
  }),
  route('channel', 'DELETE', '/api/v1/channels/{channelId}/follow', ({ db, params }) => {
    db.followed.delete(params['channelId']);
    db.followNotifications.delete(params['channelId']);
    db.channels = db.channels.map((c) => (c.id === params['channelId'] ? { ...c, followersCount: Math.max(0, c.followersCount - 1) } : c));
    return undefined;
  }),
  route('channel', 'PATCH', '/api/v1/channels/{channelId}/follow', ({ db, params, body }) => {
    if (body?.notificationsOn) db.followNotifications.add(params['channelId']);
    else db.followNotifications.delete(params['channelId']);
    return undefined;
  }),
  route('channel', 'GET', '/api/v1/users/me/following', ({ db }): FollowedChannel[] =>
    db.channels
      .filter((c) => db.followed.has(c.id))
      .map((c) => ({ id: c.id, handle: c.handle, name: c.name, avatarUrl: null, notificationsOn: db.followNotifications.has(c.id) })),
  ),
];
