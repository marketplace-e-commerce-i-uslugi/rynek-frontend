import type { Booking, CursorPage, Order, OrderStatus, Payment, PaymentMethod, ShippingMethod, Slot } from '../../api/models';
import { pln } from '../../format/format';
import type { MockDb } from '../mock-db';
import { MockHttpError, route } from '../mock-registry';

const page = <T>(items: T[]): CursorPage<T> => ({ items, nextCursor: null });

export const SHIPPING_METHODS: ShippingMethod[] = [
  { id: 'inpost', name: 'Paczkomat InPost', price: pln(999), eta: 'jutro', needsPickupPoint: true },
  { id: 'courier', name: 'Kurier', price: pln(1499), eta: 'jutro', needsPickupPoint: false },
  { id: 'pickup', name: 'Odbiór osobisty', price: pln(0), eta: 'po umówieniu', needsPickupPoint: false },
];

const PAYMENT_METHODS: PaymentMethod[] = [
  { id: 'BLIK', name: 'BLIK', description: 'Kod z aplikacji banku' },
  { id: 'CARD', name: 'Karta płatnicza', description: 'Visa, Mastercard' },
  { id: 'TRANSFER', name: 'Przelew online', description: 'Szybki przelew' },
];

const payments = new Map<string, Payment & { referenceType: string; referenceId: string }>();

function shippingTotal(db: MockDb): number {
  return db.cart.groups.reduce((sum, g) => sum + (SHIPPING_METHODS.find((m) => m.id === (g.shipping?.methodId ?? 'inpost'))?.price.amount ?? 0), 0);
}

function findOrder(db: MockDb, id: string): Order | undefined {
  return db.myOrders.find((o) => o.id === id) ?? db.sellerOrders.find((o) => o.id === id);
}

function findBooking(db: MockDb, id: string): Booking | undefined {
  return db.myBookings.find((b) => b.id === id) ?? db.sellerBookings.find((b) => b.id === id);
}

export const CART_MOCKS = [
  route('cart', 'GET', '/api/v1/cart', ({ db }) => db.recalcCart()),
  route('cart', 'POST', '/api/v1/cart/items', ({ db, body }) => {
    const offer = db.offerById(body?.offerId);
    if (!offer) throw new MockHttpError(404, 'Ta oferta nie istnieje.');
    if (offer.type === 'SERVICE') throw new MockHttpError(422, 'Usługi rezerwujesz w kalendarzu, nie w koszyku.');
    let group = db.cart.groups.find((g) => g.channel.id === offer.channel.id);
    if (!group) {
      group = { channel: offer.channel, items: [], shipping: { methodId: 'inpost', pickupPointId: null } };
      db.cart.groups.push(group);
    }
    const existing = group.items.find((i) => i.offerId === offer.id);
    if (existing) existing.quantity += body?.quantity ?? 1;
    else group.items.push({ id: db.nextId('ci'), offerId: offer.id, title: offer.title, unitPrice: offer.price, quantity: body?.quantity ?? 1, tone: offer.tone, placeholder: offer.placeholder });
    return db.recalcCart();
  }),
  route('cart', 'PATCH', '/api/v1/cart/items/{itemId}', ({ db, params, body }) => {
    for (const g of db.cart.groups) {
      const item = g.items.find((i) => i.id === params['itemId']);
      if (item) item.quantity = Math.max(1, Number(body?.quantity ?? 1));
    }
    return db.recalcCart();
  }),
  route('cart', 'DELETE', '/api/v1/cart/items/{itemId}', ({ db, params }) => {
    for (const g of db.cart.groups) g.items = g.items.filter((i) => i.id !== params['itemId']);
    return db.recalcCart();
  }),
  route('cart', 'PUT', '/api/v1/cart/sellers/{channelId}/shipping', ({ db, params, body }) => {
    const group = db.cart.groups.find((g) => g.channel.id === params['channelId']);
    if (group) group.shipping = { methodId: body?.methodId ?? 'inpost', pickupPointId: body?.pickupPointId ?? null };
    return db.recalcCart();
  }),
  route('cart', 'POST', '/api/v1/cart/checkout/preview', ({ db }) => {
    const cart = db.recalcCart();
    const shipping = shippingTotal(db);
    return { itemsTotal: cart.itemsTotal, shippingTotal: pln(shipping), total: pln(cart.itemsTotal.amount + shipping) };
  }),
  route('cart', 'DELETE', '/api/v1/cart', ({ db }) => {
    db.cart = { groups: [], itemsCount: 0, itemsTotal: pln(0) };
    return undefined;
  }),
];

export const ORDER_MOCKS = [
  route('order', 'POST', '/api/v1/orders', ({ db, body }) => {
    const address = db.addresses.find((a) => a.id === body?.addressId) ?? null;
    let groups = db.recalcCart().groups;
    if (body?.source === 'BUY_NOW') {
      const offer = db.offerById(body.offerId);
      if (!offer) throw new MockHttpError(404, 'Ta oferta nie istnieje.');
      groups = [{ channel: offer.channel, items: [{ id: 'tmp', offerId: offer.id, title: offer.title, unitPrice: offer.price, quantity: body.quantity ?? 1, tone: offer.tone, placeholder: offer.placeholder }], shipping: { methodId: 'inpost' } }];
    }
    if (!groups.length) throw new MockHttpError(422, 'Koszyk jest pusty.');
    const orders: Order[] = groups.map((g) => {
      const items = g.items.reduce((s, i) => s + i.unitPrice.amount * i.quantity, 0);
      const ship = SHIPPING_METHODS.find((m) => m.id === (g.shipping?.methodId ?? 'inpost'))?.price.amount ?? 0;
      const id = db.nextId('ord');
      return {
        id, number: `#${id.split('-')[1]}`, status: 'Oczekuje na płatność', createdAt: new Date().toISOString(), channel: g.channel, buyerName: db.user.displayName,
        lines: g.items.map((i) => ({ offerId: i.offerId, title: i.title, quantity: i.quantity, unitPrice: i.unitPrice })), total: pln(items + ship), shippingAddress: address,
      };
    });
    db.myOrders = [...orders, ...db.myOrders];
    if (body?.source !== 'BUY_NOW') db.cart = { groups: [], itemsCount: 0, itemsTotal: pln(0) };
    return orders;
  }),
  route('order', 'GET', '/api/v1/orders/mine', ({ db, query }) => {
    const status = query.get('status');
    return page(db.myOrders.filter((o) => !status || o.status === status));
  }),
  route('order', 'GET', '/api/v1/orders/{orderId}', ({ db, params }) => {
    const order = findOrder(db, params['orderId']);
    if (!order) throw new MockHttpError(404, 'Nie znaleźliśmy tego zamówienia.');
    return order;
  }),
  route('order', 'GET', '/api/v1/orders/{orderId}/timeline', ({ db, params }) => {
    const order = findOrder(db, params['orderId']);
    if (!order) throw new MockHttpError(404, 'Nie znaleźliśmy tego zamówienia.');
    const steps: OrderStatus[] = ['Oczekuje na płatność', 'Do wysłania', 'W drodze', 'Zrealizowane'];
    const reached = order.status === 'Anulowane' ? 1 : steps.indexOf(order.status) + 1;
    const start = new Date(order.createdAt).getTime();
    const entries = steps.slice(0, Math.max(1, reached)).map((status, i) => ({ status, at: new Date(start + i * 6 * 3_600_000).toISOString() }));
    return order.status === 'Anulowane' ? [...entries, { status: 'Anulowane', at: new Date().toISOString() }] : entries;
  }),
  route('order', 'POST', '/api/v1/orders/{orderId}/cancel', ({ db, params }) => {
    const order = findOrder(db, params['orderId']);
    if (!order) throw new MockHttpError(404, 'Nie znaleźliśmy tego zamówienia.');
    if (order.status === 'W drodze' || order.status === 'Zrealizowane') throw new MockHttpError(409, 'Zamówienie zostało już wysłane — zgłoś zwrot.');
    order.status = 'Anulowane';
    return order;
  }),
  route('order', 'POST', '/api/v1/orders/{orderId}/returns', ({ db, params, body }) => {
    const order = findOrder(db, params['orderId']);
    if (!order || order.status !== 'Zrealizowane') throw new MockHttpError(409, 'Zwrot zgłosisz po odebraniu zamówienia.');
    if (order.returnRequest) throw new MockHttpError(409, 'Zwrot tego zamówienia jest już zgłoszony. Czekamy na odpowiedź sprzedawcy.');
    order.returnRequest = { status: 'Zgłoszony', reason: body?.reason ?? '', requestedAt: new Date().toISOString() };
    return order;
  }),
  route('order', 'POST', '/api/v1/seller/orders/{orderId}/returns/reject', ({ db, params, body }) => {
    const order = findOrder(db, params['orderId']);
    if (!order) throw new MockHttpError(404, 'Nie znaleźliśmy tego zamówienia.');
    if (order.returnRequest?.status !== 'Zgłoszony') throw new MockHttpError(409, 'Kupujący nie zgłosił zwrotu tego zamówienia.');
    order.returnRequest = { ...order.returnRequest, status: 'Odrzucony', decision: body?.reason ?? '', decidedAt: new Date().toISOString() };
    return order;
  }),
  route('order', 'GET', '/api/v1/seller/orders', ({ db, query }) => {
    const status = query.get('status');
    return page(db.sellerOrders.filter((o) => !status || o.status === status));
  }),
  route('order', 'POST', '/api/v1/seller/orders/{orderId}/ship', ({ db, params }) => {
    const order = db.sellerOrders.find((o) => o.id === params['orderId']);
    if (!order) throw new MockHttpError(404, 'Nie znaleźliśmy tego zamówienia.');
    order.status = 'W drodze';
    order.shipmentId ??= db.nextId('sh');
    return order;
  }),
  route('order', 'POST', '/api/v1/seller/orders/{orderId}/status', ({ db, params, body }) => {
    const order = db.sellerOrders.find((o) => o.id === params['orderId']);
    if (!order) throw new MockHttpError(404, 'Nie znaleźliśmy tego zamówienia.');
    order.status = body?.status ?? order.status;
    return order;
  }),
];

export const PAYMENT_MOCKS = [
  route('payment', 'GET', '/api/v1/payments/methods', () => PAYMENT_METHODS),
  route('payment', 'POST', '/api/v1/payments', ({ db, body }) => {
    if (!body?.referenceType || !body?.referenceId || !body?.method) throw new MockHttpError(422, 'Podaj zamówienie lub rezerwację oraz metodę płatności.');
    const amount = body?.referenceType === 'BOOKING'
      ? findBooking(db, body.referenceId)?.deposit ?? pln(0)
      : pln(db.myOrders.filter((o) => o.id === body?.referenceId || (body?.referenceId ?? '').split(',').includes(o.id)).reduce((s, o) => s + o.total.amount, 0));
    const payment = { id: db.nextId('pay'), status: body?.method === 'BLIK' ? 'WAITING_FOR_BLIK' : 'SUCCEEDED', amount, redirectUrl: null, referenceType: body?.referenceType, referenceId: body?.referenceId } as Payment & { referenceType: string; referenceId: string };
    payments.set(payment.id, payment);
    if (payment.status === 'SUCCEEDED') settle(db, payment.referenceType, payment.referenceId);
    return payment;
  }),
  route('payment', 'POST', '/api/v1/payments/{paymentId}/blik', ({ db, params, body }) => {
    const payment = payments.get(params['paymentId']);
    if (!payment) throw new MockHttpError(404, 'Nie znaleźliśmy tej płatności.');
    if (!/^\d{6}$/.test(body?.code ?? '')) throw new MockHttpError(400, 'Kod BLIK ma 6 cyfr.');
    if (payment.status !== 'WAITING_FOR_BLIK') throw new MockHttpError(409, 'Ta płatność nie czeka na kod BLIK. Zacznij płatność od nowa.');
    // Jak symulator dostawcy w payment-service: 000000 to kod odrzucony przez bank.
    if (body?.code === '000000') throw new MockHttpError(422, 'Bank odrzucił kod BLIK. Wygeneruj nowy kod i spróbuj ponownie.');
    payment.status = 'SUCCEEDED';
    settle(db, payment.referenceType, payment.referenceId);
    return payment;
  }),
  route('payment', 'GET', '/api/v1/payments/{paymentId}', ({ params }) => {
    const payment = payments.get(params['paymentId']);
    if (!payment) throw new MockHttpError(404, 'Nie znaleźliśmy tej płatności.');
    return payment;
  }),
  route('payment', 'POST', '/api/v1/payments/{paymentId}/refund', ({ params }) => {
    const payment = payments.get(params['paymentId']) ?? { id: params['paymentId'], status: 'REFUNDED', amount: pln(0) };
    return { ...payment, status: 'REFUNDED', refunded: payment.amount };
  }),
  route('payment', 'GET', '/api/v1/seller/payouts', () => page([
    { id: 'po-3', amount: pln(1_245_000), createdAt: new Date(Date.now() - 2 * 86_400_000).toISOString(), status: 'W realizacji' },
    { id: 'po-2', amount: pln(980_000), createdAt: new Date(Date.now() - 16 * 86_400_000).toISOString(), status: 'Wypłacono' },
    { id: 'po-1', amount: pln(1_130_000), createdAt: new Date(Date.now() - 30 * 86_400_000).toISOString(), status: 'Wypłacono' },
  ])),
  route('payment', 'GET', '/api/v1/seller/balance', () => ({ available: pln(836_000), pending: pln(213_800), commissionPercent: 10 })),
  route('payment', 'GET', '/api/v1/seller/earnings', () => page([
    { referenceId: 'e-2', type: 'ORDER', gross: pln(41_299), commission: pln(3_800), net: pln(37_499), released: true, refunded: false, label: 'Zamówienie #1042', createdAt: new Date(Date.now() - 3 * 86_400_000).toISOString() },
    { referenceId: 'e-1', type: 'ORDER', gross: pln(12_999), commission: pln(1_150), net: pln(11_849), released: false, refunded: false, label: 'Zamówienie #1043', createdAt: new Date(Date.now() - 86_400_000).toISOString() },
  ])),
  route('payment', 'GET', '/api/v1/seller/payout-account', ({ db }) => {
    if (!db.payoutAccount) throw new MockHttpError(404, 'Nie dodano jeszcze rachunku do wypłat.');
    return db.payoutAccount;
  }),
  route('payment', 'PUT', '/api/v1/seller/payout-account', ({ db, body }) => (db.payoutAccount = body)),
];

function settle(db: MockDb, referenceType: string, referenceId: string): void {
  if (referenceType === 'BOOKING') {
    const booking = findBooking(db, referenceId);
    if (booking && booking.status === 'Oczekuje') booking.status = 'Potwierdzona';
    return;
  }
  for (const id of referenceId.split(',')) {
    const order = db.myOrders.find((o) => o.id === id);
    if (order && order.status === 'Oczekuje na płatność') order.status = 'Do wysłania';
  }
}

function slotsFor(db: MockDb, offerId: string, from: Date, to: Date): Slot[] {
  const slots: Slot[] = [];
  const taken = new Set([...db.myBookings, ...db.sellerBookings].filter((b) => b.offerId === offerId).map((b) => b.start));
  for (let d = new Date(from); d <= to; d = new Date(d.getTime() + 86_400_000)) {
    if (d.getDay() === 0) continue;
    for (const hour of [9, 11, 14, 16]) {
      const start = new Date(d);
      start.setHours(hour, 0, 0, 0);
      if (start.getTime() < Date.now()) continue;
      // Deterministycznie „zajęte” terminy, żeby kalendarz wyglądał realistycznie.
      const busy = (start.getDate() + hour) % 3 === 0 || taken.has(start.toISOString());
      slots.push({ start: start.toISOString(), free: !busy });
    }
  }
  return slots;
}

export const BOOKING_MOCKS = [
  route('booking', 'GET', '/api/v1/services/{offerId}/availability', ({ db, params }) =>
    db.availability[params['offerId']] ?? {
      weekly: [1, 2, 3, 4, 5].map((day) => ({ day, from: '08:00', to: '18:00' })).concat({ day: 6, from: '09:00', to: '14:00' }),
      exceptions: [], slotMinutes: 120,
    },
  ),
  route('booking', 'PUT', '/api/v1/services/{offerId}/availability', ({ db, params, body }) => (db.availability[params['offerId']] = body)),
  route('booking', 'GET', '/api/v1/services/{offerId}/slots', ({ db, params, query }) => {
    const from = new Date(query.get('from') ?? Date.now());
    const to = new Date(query.get('to') ?? Date.now() + 30 * 86_400_000);
    return slotsFor(db, params['offerId'], from, to);
  }),
  route('booking', 'GET', '/api/v1/services/{offerId}/next-slot', ({ db, params }) => {
    const free = slotsFor(db, params['offerId'], new Date(), new Date(Date.now() + 30 * 86_400_000)).find((s) => s.free);
    return { start: params['offerId'] === 'of-hydraulik' ? null : free?.start ?? null };
  }),
  route('booking', 'POST', '/api/v1/bookings', ({ db, body }) => {
    const offer = db.offerById(body?.offerId);
    if (!offer?.service) throw new MockHttpError(422, 'Tej oferty nie da się zarezerwować.');
    if (!body?.address) throw new MockHttpError(422, 'Podaj adres wykonania usługi.');
    const estimate = offer.service.priceFrom.amount * (offer.service.unit === 'm²' ? 20 : offer.service.unit === 'godz.' ? 4 : 1);
    const booking: Booking = {
      id: db.nextId('bk'), offerId: offer.id, offerTitle: offer.title, channel: offer.channel, customerName: db.user.displayName, start: body.start,
      address: body.address, notes: body.notes, status: 'Oczekuje', estimatedPrice: pln(estimate), deposit: pln(Math.round((estimate * offer.service.depositPercent) / 100)),
    };
    db.myBookings = [booking, ...db.myBookings];
    return booking;
  }),
  route('booking', 'GET', '/api/v1/bookings/mine', ({ db, query }) => {
    const status = query.get('status');
    return page(db.myBookings.filter((b) => !status || b.status === status));
  }),
  route('booking', 'GET', '/api/v1/bookings/{bookingId}', ({ db, params }) => {
    const booking = findBooking(db, params['bookingId']);
    if (!booking) throw new MockHttpError(404, 'Nie znaleźliśmy tej rezerwacji.');
    return booking;
  }),
  route('booking', 'POST', '/api/v1/bookings/{bookingId}/cancel', ({ db, params }) => {
    const booking = findBooking(db, params['bookingId']);
    if (!booking) throw new MockHttpError(404, 'Nie znaleźliśmy tej rezerwacji.');
    booking.status = 'Anulowana';
    return booking;
  }),
  route('booking', 'POST', '/api/v1/bookings/{bookingId}/accept-proposal', ({ db, params }) => {
    const booking = findBooking(db, params['bookingId']);
    if (!booking) throw new MockHttpError(404, 'Nie znaleźliśmy tej rezerwacji.');
    if (booking.status !== 'Inny termin') throw new MockHttpError(409, 'Usługodawca nie zaproponował innego terminu.');
    booking.status = 'Potwierdzona';
    return booking;
  }),
  route('booking', 'GET', '/api/v1/bookings/{bookingId}/calendar.ics', ({ db, params }) => {
    const booking = findBooking(db, params['bookingId']);
    const stamp = (iso: string) => iso.replace(/[-:]/g, '').replace(/\.\d{3}/, '');
    const start = booking?.start ?? new Date().toISOString();
    const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Rynek//PL', 'BEGIN:VEVENT', `UID:${params['bookingId']}@rynek`, `DTSTART:${stamp(start)}`,
      `SUMMARY:${booking?.offerTitle ?? 'Rezerwacja'}`, `LOCATION:${booking?.address ?? ''}`, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
    return new Blob([ics], { type: 'text/calendar' });
  }),
  route('booking', 'GET', '/api/v1/seller/bookings', ({ db, query }) => {
    const status = query.get('status');
    return page(db.sellerBookings.filter((b) => !status || b.status === status));
  }),
  route('booking', 'POST', '/api/v1/seller/bookings/{bookingId}/accept', ({ db, params }) => setSellerBooking(db, params['bookingId'], 'Potwierdzona')),
  route('booking', 'POST', '/api/v1/seller/bookings/{bookingId}/decline', ({ db, params }) => setSellerBooking(db, params['bookingId'], 'Anulowana')),
  route('booking', 'POST', '/api/v1/seller/bookings/{bookingId}/propose-time', ({ db, params, body }) => {
    const booking = setSellerBooking(db, params['bookingId'], 'Inny termin');
    booking.start = body?.start ?? booking.start;
    return booking;
  }),
  route('booking', 'POST', '/api/v1/seller/bookings/{bookingId}/complete', ({ db, params }) => setSellerBooking(db, params['bookingId'], 'Wykonana')),
];

function setSellerBooking(db: MockDb, id: string, status: Booking['status']): Booking {
  const booking = db.sellerBookings.find((b) => b.id === id);
  if (!booking) throw new MockHttpError(404, 'Nie znaleźliśmy tej rezerwacji.');
  booking.status = status;
  return booking;
}

export const SHIPPING_MOCKS = [
  route('shipping', 'GET', '/api/v1/shipping/methods', () => SHIPPING_METHODS),
  route('shipping', 'GET', '/api/v1/shipping/pickup-points', ({ query }) => {
    const city = query.get('city') || 'Warszawa';
    return [
      { id: 'WAW01M', name: 'Paczkomat WAW01M', address: `ul. Marszałkowska 10, ${city}`, distanceKm: 0.4 },
      { id: 'WAW22A', name: 'Paczkomat WAW22A', address: `ul. Świętokrzyska 30, ${city}`, distanceKm: 0.9 },
      { id: 'WAW07K', name: 'Paczkomat WAW07K', address: `al. Jerozolimskie 54, ${city}`, distanceKm: 1.3 },
    ];
  }),
  route('shipping', 'POST', '/api/v1/shipping/shipments', ({ db, body }) => {
    const order = db.sellerOrders.find((o) => o.id === body?.orderId);
    const shipment = { id: db.nextId('sh'), carrier: body?.carrier ?? 'InPost', trackingNumber: `6800${Math.floor(Math.random() * 1e10)}` };
    if (order) order.shipmentId = shipment.id;
    return shipment;
  }),
  route('shipping', 'GET', '/api/v1/shipping/shipments/{shipmentId}/label', ({ params }) =>
    new Blob([`Etykieta przesyłki ${params['shipmentId']} (dane przykładowe)`], { type: 'text/plain' }),
  ),
  route('shipping', 'GET', '/api/v1/shipping/shipments/{shipmentId}/tracking', () => [
    { at: new Date(Date.now() - 20 * 3_600_000).toISOString(), status: 'Nadana', location: 'Warszawa' },
    { at: new Date(Date.now() - 10 * 3_600_000).toISOString(), status: 'W sortowni', location: 'Pruszków' },
    { at: new Date(Date.now() - 2 * 3_600_000).toISOString(), status: 'Wydana do doręczenia', location: 'Warszawa' },
  ]),
];
