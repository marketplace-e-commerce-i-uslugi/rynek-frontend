import type {
  Address, AppNotification, Availability, Booking, Cart, CartSellerGroup, Category, Channel, ChannelRef, Chat,
  ChatMessage, ExternalVideo, MyOffer, NotificationSettings, Offer, OfferCard, Order, PayoutAccount, Preferences,
  Question, Review, SavedSearch, TiktokConnection, User, Video,
} from '../api/models';
import { pln } from '../format/format';

/**
 * Baza danych przykładowych w pamięci. Treści pochodzą z makiet design systemu (rynek-docs/design-system).
 * Mutacje (koszyk, obserwowanie, czat, rezerwacje…) zmieniają ten stan, więc całe ścieżki da się przeklikać.
 * Stan żyje do odświeżenia strony.
 */

const now = Date.now();
const hoursAgo = (h: number) => new Date(now - h * 3_600_000).toISOString();
const daysFromNow = (d: number, hour = 11) => {
  const date = new Date(now + d * 86_400_000);
  date.setHours(hour, 0, 0, 0);
  return date.toISOString();
};

const CHANNELS: Channel[] = [
  { id: 'ch-em', handle: 'elektromarket', name: 'Elektro-Market', description: 'Narzędzia i elektronarzędzia z gwarancją. Wysyłka w 24 h.', verified: true, followersCount: 12_400, offersCount: 86, rating: { average: 4.9, count: 1200 } },
  { id: 'ch-mk', handle: 'marekk', name: 'Marek K.', description: 'Sprzedaję rzeczy, z których już nie korzystam.', verified: true, followersCount: 140, offersCount: 4, rating: { average: 4.7, count: 86 } },
  { id: 'ch-rk', handle: 'remontykowalski', name: 'Remonty Kowalski', description: 'Malowanie, gładzie i drobne remonty na Mazowszu. Wycena bezpłatna.', verified: true, followersCount: 3_900, offersCount: 12, rating: { average: 5.0, count: 214 } },
  { id: 'ch-dk', handle: 'domikawa', name: 'Dom i Kawa', description: 'Ekspresy, młynki i akcesoria do kawy. Serwis gwarancyjny w Polsce.', verified: true, followersCount: 21_300, offersCount: 240, rating: { average: 4.8, count: 3400 } },
  { id: 'ch-cp', handle: 'cleanpro', name: 'CleanPro', description: 'Sprzątanie biur i mieszkań w Warszawie. Faktura VAT.', verified: true, followersCount: 2_100, offersCount: 6, rating: { average: 4.9, count: 540 } },
  { id: 'ch-rh', handle: 'refurbhub', name: 'Refurb Hub', description: 'Laptopy poleasingowe z gwarancją 12 miesięcy.', verified: true, followersCount: 8_700, offersCount: 410, rating: { average: 4.8, count: 920 } },
];

const ref = (c: Channel): ChannelRef => ({ id: c.id, handle: c.handle, name: c.name, verified: c.verified, avatarUrl: null });
const ch = (id: string) => CHANNELS.find((c) => c.id === id)!;

function offer(o: Partial<Offer> & Pick<Offer, 'id' | 'title' | 'type' | 'price' | 'tone' | 'placeholder' | 'location'> & { channelId: string }): Offer {
  const channel = ch(o.channelId);
  return {
    status: 'PUBLISHED', description: '', categoryId: 'cat-el', categoryPath: [], params: [], tags: [], photoUrls: [], photoMediaIds: [],
    questionsCount: 0, createdAt: hoursAgo(48), condition: null, priceUnit: null, videoDurationSec: null, thumbnailUrl: null,
    nextSlot: null, delivery: null, service: null, stock: null, videoId: null,
    ...o,
    channel: ref(channel),
    rating: channel.rating,
  };
}

const OFFERS: Offer[] = [
  offer({ id: 'of-wiertarka', channelId: 'ch-em', type: 'PRODUCT', title: 'Wiertarka udarowa Bosch 18V, 2 akumulatory', price: pln(38900), condition: 'Nowy', tone: 1, placeholder: 'Wiertarka', videoDurationSec: 42, location: 'Warszawa', videoId: 'vid-wiertarka', stock: 14, questionsCount: 12,
    description: 'Wiertarka udarowa 18V z dwoma akumulatorami 4 Ah, ładowarką i walizką. Metalowy uchwyt, 2 biegi, dźwignia kierunku.',
    categoryId: 'cat-el-wiertarki', categoryPath: ['Elektronarzędzia', 'Wiertarki'], tags: ['Gwarancja 24 mies.'],
    params: [{ label: 'Napięcie', value: '18 V' }, { label: 'Akumulatory', value: '2 × 4 Ah' }, { label: 'Gwarancja', value: '24 miesiące' }, { label: 'W zestawie', value: 'ładowarka, walizka' }],
    delivery: { fromPrice: pln(999), eta: 'jutro u Ciebie' } }),
  offer({ id: 'of-rower', channelId: 'ch-mk', type: 'PRODUCT', title: 'Rower miejski 28" Kross, stan bardzo dobry', price: pln(115000), condition: 'Używany', tone: 3, placeholder: 'Rower', videoDurationSec: 68, location: 'Kraków', videoId: 'vid-rower', stock: 1, questionsCount: 3,
    description: 'Rower miejski Kross, rama 19", po serwisie w październiku. Nowe opony i klocki hamulcowe.', categoryId: 'cat-sport', categoryPath: ['Sport', 'Rowery'],
    params: [{ label: 'Rama', value: '19"' }, { label: 'Koła', value: '28"' }], delivery: { fromPrice: pln(4999), eta: 'do 3 dni' } }),
  offer({ id: 'of-malowanie', channelId: 'ch-rk', type: 'SERVICE', title: 'Malowanie mieszkań — kompleksowo', price: pln(3500), priceUnit: 'm²', tone: 2, placeholder: 'Remont', videoDurationSec: 55, location: 'Mazowieckie', videoId: 'vid-malowanie', questionsCount: 5,
    description: 'Malowanie ścian i sufitów, gładzie, zabezpieczenie mebli i podłóg. Sprzątamy po sobie.', categoryId: 'cat-remonty', categoryPath: ['Remonty', 'Malowanie'], tags: ['Wycena bezpłatna'],
    nextSlot: daysFromNow(2), service: { priceFrom: pln(3500), unit: 'm²', area: 'Warszawa i okolice do 40 km', durationMin: 480, depositPercent: 20 } }),
  offer({ id: 'of-ekspres', channelId: 'ch-dk', type: 'PRODUCT', title: 'Ekspres do kawy DeLonghi Magnifica S', price: pln(129900), condition: 'Nowy', tone: 4, placeholder: 'Ekspres', videoDurationSec: 130, location: 'Cała Polska', videoId: 'vid-ekspres', stock: 32,
    description: 'Automatyczny ekspres ciśnieniowy z młynkiem i spieniaczem mleka.', categoryId: 'cat-dom', categoryPath: ['Dom i ogród', 'AGD'], delivery: { fromPrice: pln(0), eta: 'jutro u Ciebie' } }),
  offer({ id: 'of-sprzatanie', channelId: 'ch-cp', type: 'SERVICE', title: 'Sprzątanie biur i mieszkań, faktura VAT', price: pln(4500), priceUnit: 'godz.', tone: 1, placeholder: 'Sprzątanie', videoDurationSec: 38, location: 'Warszawa', videoId: 'vid-sprzatanie',
    description: 'Sprzątanie jednorazowe i cykliczne. Własne środki i sprzęt.', categoryId: 'cat-uslugi', categoryPath: ['Usługi', 'Sprzątanie'],
    nextSlot: daysFromNow(1, 9), service: { priceFrom: pln(4500), unit: 'godz.', area: 'Warszawa', durationMin: 120, depositPercent: 20 } }),
  offer({ id: 'of-laptop', channelId: 'ch-rh', type: 'PRODUCT', title: 'Laptop Lenovo ThinkPad T14, gwarancja 12 mies.', price: pln(245000), condition: 'Poleasingowy', tone: 3, placeholder: 'Laptop', videoDurationSec: 91, location: 'Wrocław', videoId: 'vid-laptop', stock: 7,
    description: 'Intel Core i5, 16 GB RAM, SSD 512 GB, ekran 14" Full HD. Bateria po wymianie.', categoryId: 'cat-el', categoryPath: ['Elektronika', 'Laptopy'], delivery: { fromPrice: pln(1499), eta: 'jutro u Ciebie' } }),
  offer({ id: 'of-kosiarka', channelId: 'ch-em', type: 'PRODUCT', title: 'Kosiarka akumulatorowa Makita 36V, kosz 50 l', price: pln(169900), condition: 'Nowy', tone: 2, placeholder: 'Kosiarka', location: 'Warszawa', stock: 5,
    description: 'Kosiarka 2 × 18 V, szerokość koszenia 43 cm.', categoryId: 'cat-dom', categoryPath: ['Dom i ogród', 'Ogród'], delivery: { fromPrice: pln(1999), eta: 'do 2 dni' } }),
  offer({ id: 'of-hydraulik', channelId: 'ch-rk', type: 'SERVICE', title: 'Hydraulik — usuwanie awarii i biały montaż', price: pln(12000), priceUnit: 'wizyta', tone: 4, placeholder: 'Hydraulik', videoDurationSec: 47, location: 'Warszawa', videoId: 'vid-hydraulik',
    description: 'Przyjazd w 24 h, wymiana baterii, podłączenie pralki i zmywarki.', categoryId: 'cat-remonty', categoryPath: ['Remonty', 'Hydraulika'],
    nextSlot: null, service: { priceFrom: pln(12000), unit: 'wizyta', area: 'Warszawa', durationMin: 90, depositPercent: 0 } }),
  offer({ id: 'of-smartfon', channelId: 'ch-rh', type: 'PRODUCT', title: 'Smartfon Samsung Galaxy S24 128 GB, jak nowy', price: pln(219900), condition: 'Używany', tone: 1, placeholder: 'Smartfon', videoDurationSec: 75, location: 'Wrocław', videoId: 'vid-smartfon', stock: 2,
    description: 'Bez rys, bateria 98%, komplet pudełkowy.', categoryId: 'cat-el', categoryPath: ['Elektronika', 'Telefony'], delivery: { fromPrice: pln(999), eta: 'jutro u Ciebie' } }),
];

function video(id: string, offerId: string | null, title: string, durationSec: number, vertical: boolean, viewCount: number, tone: 1 | 2 | 3 | 4, channelId: string): Video {
  return { id, offerId, title, durationSec, vertical, viewCount, tone, captions: true, embedUrl: null, coverUrl: null, channel: ref(ch(channelId)) };
}

const VIDEOS: Video[] = [
  video('vid-wiertarka', 'of-wiertarka', 'Wiertarka w użyciu', 42, false, 18_200, 1, 'ch-em'),
  video('vid-rower', 'of-rower', 'Rower po serwisie', 68, false, 3_100, 3, 'ch-mk'),
  video('vid-malowanie', 'of-malowanie', 'Prezentacja realizacji', 55, false, 9_800, 2, 'ch-rk'),
  video('vid-ekspres', 'of-ekspres', 'Ekspres krok po kroku', 130, false, 26_000, 4, 'ch-dk'),
  video('vid-sprzatanie', 'of-sprzatanie', 'Sprzątanie biura 200 m²', 38, false, 2_400, 1, 'ch-cp'),
  video('vid-laptop', 'of-laptop', 'Test laptopa T14', 91, false, 5_600, 3, 'ch-rh'),
  video('vid-hydraulik', 'of-hydraulik', 'Wymiana baterii w 10 minut', 47, false, 4_300, 4, 'ch-rk'),
  video('vid-smartfon', 'of-smartfon', 'Stan telefonu z bliska', 75, false, 1_900, 1, 'ch-rh'),
  video('sh-1', 'of-wiertarka', 'Wiertarka 18V w betonie', 28, true, 12_000, 1, 'ch-em'),
  video('sh-2', 'of-malowanie', 'Malowanie w 1 dzień', 45, true, 8_400, 2, 'ch-rk'),
  video('sh-3', 'of-rower', 'Rower po serwisie', 33, true, 3_100, 3, 'ch-mk'),
  video('sh-4', 'of-ekspres', 'Latte z Magnifica S', 52, true, 31_000, 4, 'ch-dk'),
  video('sh-5', null, 'Jak wybrać wiertarkę do domu', 59, true, 12_000, 1, 'ch-em'),
];

const CATEGORIES: Category[] = [
  { id: 'cat-el', name: 'Elektronika', children: [{ id: 'cat-el-laptopy', name: 'Laptopy' }, { id: 'cat-el-telefony', name: 'Telefony' }] },
  { id: 'cat-el-narzedzia', name: 'Elektronarzędzia', children: [{ id: 'cat-el-wiertarki', name: 'Wiertarki' }, { id: 'cat-el-szlifierki', name: 'Szlifierki' }] },
  { id: 'cat-dom', name: 'Dom i ogród', children: [{ id: 'cat-dom-agd', name: 'AGD' }, { id: 'cat-dom-ogrod', name: 'Ogród' }] },
  { id: 'cat-remonty', name: 'Remonty', children: [{ id: 'cat-rem-malowanie', name: 'Malowanie' }, { id: 'cat-rem-hydraulika', name: 'Hydraulika' }] },
  { id: 'cat-moto', name: 'Motoryzacja' },
  { id: 'cat-moda', name: 'Moda' },
  { id: 'cat-sport', name: 'Sport' },
  { id: 'cat-dzieci', name: 'Dla dzieci' },
  { id: 'cat-it', name: 'Usługi IT' },
  { id: 'cat-uslugi', name: 'Sprzątanie' },
  { id: 'cat-zdrowie', name: 'Zdrowie i uroda' },
];

export function toCard(o: Offer): OfferCard {
  const { id, type, title, price, priceUnit, condition, thumbnailUrl, tone, placeholder, videoDurationSec, channel, rating, location, nextSlot } = o;
  return { id, type, title, price, priceUnit, condition, thumbnailUrl, tone, placeholder, videoDurationSec, channel, rating, location, nextSlot };
}

export class MockDb {
  user: User = {
    id: 'u-bw', email: 'bartosz@example.pl', phone: '+48 600 000 000', phoneVerified: false, displayName: 'Bartosz W.', initials: 'BW',
    roles: ['BUYER', 'MERCHANT', 'SERVICE_PROVIDER'], channelId: 'ch-em', channelHandle: 'elektromarket', onboarded: true,
  };
  preferences: Preferences = { interests: ['Elektronika', 'Dom i ogród', 'Remonty'], location: 'Warszawa', theme: 'system' };
  channels = structuredClone(CHANNELS);
  offers = structuredClone(OFFERS);
  videos = structuredClone(VIDEOS);
  categories = CATEGORIES;
  followed = new Set(['ch-em', 'ch-rk', 'ch-dk', 'ch-cp']);
  followNotifications = new Set(['ch-em']);
  saved = new Set(['of-ekspres', 'of-malowanie']);
  likedOffers = new Set<string>();
  addresses: Address[] = [
    { id: 'addr-1', label: 'Dom', fullName: 'Bartosz W.', phone: '+48 600 000 000', street: 'ul. Przykładowa 5', postalCode: '00-001', city: 'Warszawa', isDefault: true },
  ];
  searchHistory = ['wiertarka udarowa', 'malowanie mieszkań', 'ekspres do kawy'];
  savedSearches: SavedSearch[] = [{ id: 'ss-1', label: 'Wiertarki do 400 zł w Warszawie', filters: { q: 'wiertarka', priceMax: 400, city: 'Warszawa' }, notify: true }];

  questions: Record<string, Question[]> = {
    'of-wiertarka': [
      { id: 'q-1', author: { name: 'Anna', initials: 'AN' }, text: 'Czy w zestawie jest walizka?', createdAt: hoursAgo(48), likes: 7, answer: { text: 'Tak, walizka i ładowarka w komplecie.', createdAt: hoursAgo(46) } },
      { id: 'q-2', author: { name: 'Piotr', initials: 'PI' }, text: 'Czy wiertarka nadaje się do betonu?', createdAt: hoursAgo(120), likes: 3, answer: { text: 'Tak, ma funkcję udaru. Do betonu polecamy wiertła SDS.', createdAt: hoursAgo(118) } },
      { id: 'q-3', author: { name: 'Kasia', initials: 'KA' }, text: 'Jaki jest czas pracy na jednym akumulatorze?', createdAt: hoursAgo(10), likes: 1, answer: null },
    ],
  };

  reviews: Record<string, Review[]> = {
    'ch-em': [
      { id: 'rv-1', author: { name: 'Anna K.', initials: 'AK' }, rating: 5, text: 'Wysyłka w 24 h, wiertarka dokładnie jak w filmie.', verifiedPurchase: true, createdAt: hoursAgo(72), offerTitle: 'Wiertarka udarowa Bosch 18V', reply: { text: 'Dziękujemy za zakup!', createdAt: hoursAgo(70) } },
      { id: 'rv-2', author: { name: 'Marek P.', initials: 'MP' }, rating: 4, text: 'Dobry kontakt. Paczka przyszła dzień później niż planowo.', verifiedPurchase: true, createdAt: hoursAgo(200), offerTitle: 'Kosiarka Makita 36V', reply: null },
    ],
    'ch-rk': [
      { id: 'rv-3', author: { name: 'Ewa S.', initials: 'ES' }, rating: 5, text: 'Szybko, czysto i w terminie. Polecam.', verifiedPurchase: true, createdAt: hoursAgo(300), offerTitle: 'Malowanie mieszkań', reply: null },
    ],
  };

  chats: Chat[] = [
    { id: 'chat-ak', role: 'selling', counterpart: { name: 'Anna K.', initials: 'AK', verified: false }, lastMessage: 'Czy w zestawie jest walizka?', lastMessageAt: hoursAgo(0.5), unread: 1, offer: toCard(OFFERS[0]), blocked: false, responseTime: null },
    { id: 'chat-rk', role: 'buying', counterpart: { name: 'Remonty Kowalski', initials: 'RK', verified: true }, lastMessage: 'Proponuję czwartek, godz. 11:00', lastMessageAt: hoursAgo(2), unread: 2, offer: toCard(OFFERS[2]), blocked: false, responseTime: 'Odpowiada zwykle w ciągu godziny' },
    { id: 'chat-mk', role: 'buying', counterpart: { name: 'Marek K.', initials: 'MK', verified: true }, lastMessage: 'Czy rower nadal aktualny?', lastMessageAt: hoursAgo(26), unread: 0, offer: toCard(OFFERS[1]), blocked: false, responseTime: null },
    { id: 'chat-cp', role: 'buying', counterpart: { name: 'CleanPro', initials: 'CP', verified: true }, lastMessage: 'Dziękujemy za rezerwację', lastMessageAt: hoursAgo(80), unread: 0, offer: toCard(OFFERS[4]), blocked: false, responseTime: null },
  ];

  messages: Record<string, ChatMessage[]> = {
    'chat-rk': [
      { id: 'm-1', chatId: 'chat-rk', mine: true, text: 'Dzień dobry, chciałbym pomalować mieszkanie 50 m². Kiedy macie wolny termin?', sentAt: hoursAgo(3), status: 'Przeczytano' },
      { id: 'm-2', chatId: 'chat-rk', mine: false, text: 'Dzień dobry, w tym tygodniu mamy jeszcze wolny czwartek.', sentAt: hoursAgo(2.2), status: 'Przeczytano' },
      { id: 'm-3', chatId: 'chat-rk', mine: false, text: 'Proponuję czwartek, godz. 11:00', sentAt: hoursAgo(2), status: 'Przeczytano' },
    ],
    'chat-ak': [
      { id: 'm-4', chatId: 'chat-ak', mine: false, text: 'Dzień dobry, czy wiertarka jest dostępna od ręki?', sentAt: hoursAgo(1), status: 'Przeczytano' },
      { id: 'm-5', chatId: 'chat-ak', mine: true, text: 'Dzień dobry, tak. Wysyłam dziś do 16:00.', sentAt: hoursAgo(0.8), status: 'Przeczytano' },
      { id: 'm-6', chatId: 'chat-ak', mine: false, text: 'Czy w zestawie jest walizka?', sentAt: hoursAgo(0.5), status: 'Wysłano' },
    ],
    'chat-mk': [{ id: 'm-7', chatId: 'chat-mk', mine: true, text: 'Czy rower nadal aktualny?', sentAt: hoursAgo(26), status: 'Wysłano' }],
    'chat-cp': [{ id: 'm-8', chatId: 'chat-cp', mine: false, text: 'Dziękujemy za rezerwację', sentAt: hoursAgo(80), status: 'Przeczytano' }],
  };

  cart: Cart = { groups: [], itemsCount: 0, itemsTotal: pln(0) };

  myOrders: Order[] = [
    { id: 'ord-9001', number: '#9001', status: 'W drodze', createdAt: hoursAgo(30), channel: ref(ch('ch-dk')), buyerName: 'Bartosz W.', lines: [{ offerId: 'of-ekspres', title: 'Ekspres do kawy DeLonghi Magnifica S', quantity: 1, unitPrice: pln(129900) }], total: pln(129900), shipmentId: 'sh-9001' },
    { id: 'ord-8890', number: '#8890', status: 'Zrealizowane', createdAt: hoursAgo(400), channel: ref(ch('ch-rh')), buyerName: 'Bartosz W.', lines: [{ offerId: 'of-laptop', title: 'Laptop Lenovo ThinkPad T14', quantity: 1, unitPrice: pln(245000) }], total: pln(246499), shipmentId: 'sh-8890', reviewed: false },
  ];

  sellerOrders: Order[] = [
    { id: 'ord-10482', number: '#10482', status: 'Do wysłania', createdAt: hoursAgo(3), channel: ref(ch('ch-em')), buyerName: 'Anna K.', lines: [{ offerId: 'of-wiertarka', title: 'Wiertarka Bosch 18V', quantity: 1, unitPrice: pln(38900) }], total: pln(38900) },
    { id: 'ord-10481', number: '#10481', status: 'W drodze', createdAt: hoursAgo(28), channel: ref(ch('ch-em')), buyerName: 'Marek P.', lines: [{ offerId: 'of-kosiarka', title: 'Kosiarka Makita 36V', quantity: 1, unitPrice: pln(169900) }], total: pln(169900), shipmentId: 'sh-10481' },
    { id: 'ord-10480', number: '#10480', status: 'Zrealizowane', createdAt: hoursAgo(120), channel: ref(ch('ch-em')), buyerName: 'Ewa S.', lines: [{ offerId: 'of-wiertarka', title: 'Wiertarka Bosch 18V', quantity: 2, unitPrice: pln(37000) }], total: pln(74000), shipmentId: 'sh-10480' },
  ];

  myBookings: Booking[] = [
    { id: 'bk-1', offerId: 'of-sprzatanie', offerTitle: 'Sprzątanie biur i mieszkań, faktura VAT', channel: ref(ch('ch-cp')), customerName: 'Bartosz W.', start: daysFromNow(3, 9), address: 'ul. Przykładowa 5, Warszawa', status: 'Potwierdzona', estimatedPrice: pln(18000), deposit: pln(3600) },
  ];

  sellerBookings: Booking[] = [
    { id: 'bk-2', offerId: 'of-malowanie', offerTitle: 'Malowanie mieszkań — kompleksowo', channel: ref(ch('ch-rk')), customerName: 'Jan N.', start: daysFromNow(4, 11), address: 'ul. Długa 12, Warszawa', notes: 'Salon 20 m²', status: 'Oczekuje', estimatedPrice: pln(70000), deposit: pln(14000) },
    { id: 'bk-3', offerId: 'of-hydraulik', offerTitle: 'Hydraulik — usuwanie awarii', channel: ref(ch('ch-rk')), customerName: 'Ola P.', start: daysFromNow(1, 14), address: 'ul. Krótka 3, Warszawa', status: 'Potwierdzona', estimatedPrice: pln(12000), deposit: pln(0) },
  ];

  availability: Record<string, Availability> = {};

  notifications: AppNotification[] = [
    { id: 'n-1', title: 'Nowa wiadomość', body: 'Anna K.: Czy w zestawie jest walizka?', createdAt: hoursAgo(0.5), read: false, link: '/wiadomosci/chat-ak' },
    { id: 'n-2', title: 'Zamówienie #10482', body: 'Nowe zamówienie do wysłania.', createdAt: hoursAgo(3), read: false, link: '/sprzedawca/zamowienia' },
    { id: 'n-3', title: 'Dom i Kawa dodał film', body: 'Latte z Magnifica S', createdAt: hoursAgo(20), read: true, link: '/kanal/domikawa' },
  ];
  notificationSettings: NotificationSettings = { push: true, email: true, categories: { messages: true, orders: true, bookings: true, followed: false } };

  myOffers: MyOffer[] = [
    { id: 'of-wiertarka', title: 'Wiertarka udarowa Bosch 18V, 2 akumulatory', status: 'PUBLISHED', price: pln(38900), stock: 14, views: 4200, type: 'PRODUCT', tone: 1 },
    { id: 'of-kosiarka', title: 'Kosiarka akumulatorowa Makita 36V, kosz 50 l', status: 'PUBLISHED', price: pln(169900), stock: 5, views: 1300, type: 'PRODUCT', tone: 2 },
    { id: 'of-szkic', title: 'Szlifierka kątowa 125 mm', status: 'DRAFT', price: pln(24900), stock: 0, views: 0, type: 'PRODUCT', tone: 3 },
    { id: 'of-malowanie', title: 'Malowanie mieszkań — kompleksowo', status: 'PUBLISHED', price: pln(3500), priceUnit: 'm²', stock: null, views: 2900, type: 'SERVICE', tone: 2 },
  ];

  tiktok: TiktokConnection = { connected: false, scopes: [], displayName: null, expiresAt: null, lastSyncAt: null };
  tiktokVideos: ExternalVideo[] = [
    { externalVideoId: 'tt-101', title: 'Wiertarka w betonie — test', durationSec: 28, vertical: true, viewCount: 12_000, coverUrl: null },
    { externalVideoId: 'tt-102', title: 'Unboxing kosiarki Makita', durationSec: 64, vertical: false, viewCount: 4_100, coverUrl: null },
  ];
  verification: 'NONE' | 'PENDING' | 'VERIFIED' = 'VERIFIED';
  payoutAccount: PayoutAccount | null = { holder: 'Elektro-Market Sp. z o.o.', iban: 'PL61 1090 1014 0000 0712 1981 2874' };

  private seq = 1000;
  nextId(prefix: string): string {
    return `${prefix}-${++this.seq}`;
  }

  offerById(id: string): Offer | undefined {
    return this.offers.find((o) => o.id === id);
  }

  channelById(id: string): Channel | undefined {
    const c = this.channels.find((x) => x.id === id);
    return c && { ...c, following: this.followed.has(c.id), notificationsOn: this.followNotifications.has(c.id) };
  }

  cards(filter: (o: Offer) => boolean = () => true): OfferCard[] {
    return this.offers.filter((o) => o.status === 'PUBLISHED' && filter(o)).map(toCard);
  }

  recalcCart(): Cart {
    const groups: CartSellerGroup[] = this.cart.groups.filter((g) => g.items.length > 0);
    const items = groups.flatMap((g) => g.items);
    this.cart = {
      groups,
      itemsCount: items.reduce((n, i) => n + i.quantity, 0),
      itemsTotal: pln(items.reduce((sum, i) => sum + i.unitPrice.amount * i.quantity, 0)),
    };
    return this.cart;
  }
}

/** Jedna instancja na sesję przeglądarki; resetMockDb() używany w testach. */
export let mockDb = new MockDb();
export function resetMockDb(): void {
  mockDb = new MockDb();
}
