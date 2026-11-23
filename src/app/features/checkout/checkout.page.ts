import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { forkJoin, of, switchMap } from 'rxjs';
import { apiResource } from '../../core/api/api-resource';
import { Apis } from '../../core/api/apis';
import type { AddressInput, Order, Payment, PaymentMethodId } from '../../core/api/models';
import { formatMoney, pln } from '../../core/format/format';
import { MoneyPipe } from '../../core/format/format.pipes';
import { CartStore } from '../../core/stores/cart.store';
import { ToastService } from '../../core/toast.service';
import { PageHeader } from '../../ui/page-header';
import { StateView } from '../../ui/state-view';
import { Thumb } from '../../ui/thumb';
import { PaymentStep } from './payment-step';

/**
 * Screen08 Dostawa i płatność. Z koszyka (source CART) albo „Kup teraz” (?offerId=&qty=, source BUY_NOW).
 * identity: adresy; shipping: metody; order: POST /orders (Idempotency-Key); payment: POST /payments, /blik.
 * Jedyny przycisk accent zawiera kwotę: „Zapłać 398,99 zł”.
 */
@Component({
  selector: 'r-checkout-page',
  imports: [FormsModule, RouterLink, PageHeader, StateView, Thumb, PaymentStep, MoneyPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .layout { display: grid; gap: 24px; align-items: start; }
    @media (min-width: 900px) { .layout { grid-template-columns: minmax(0, 1fr) 280px; } .sum { position: sticky; top: 80px; } }
    .r-opt { min-height: 52px; padding: 6px 12px; margin-bottom: 8px; }
    .t-over { margin: 16px 0 8px; }
  `,
  template: `
    <div class="page medium">
      <r-page-header title="Dostawa i płatność" [large]="true" />
      @if (orderClosed()) {
        <div class="r-card" role="alert" style="margin-bottom:16px"><b>To zamówienie nie czeka już na płatność.</b>
          <p class="t-cap" style="margin:6px 0 12px">Zostało anulowane (np. po 30 minutach bez płatności) albo jest już opłacone. Zapas wrócił do sprzedaży.</p>
          <a class="r-btn secondary" routerLink="/profil/zamowienia">Moje zamówienia</a> <a class="r-btn ghost" routerLink="/">Wróć do ofert</a></div>
      }
      <div class="layout">
        <div>
          <fieldset style="border:0;margin:0;padding:0">
            <legend class="t-over">Adres dostawy</legend>
            <r-state [res]="addresses" emptyTitle="Dodaj adres dostawy" emptyIcon="pin">
              @for (a of addresses.value() ?? []; track a.id) {
                <label class="r-opt" [class.on]="addressId() === a.id">
                  <input type="radio" class="sr-only" name="addr" [checked]="addressId() === a.id" (change)="addressId.set(a.id)" />
                  <span class="r-rd" [class.on]="addressId() === a.id" aria-hidden="true"></span>
                  <span class="grow"><b>{{ a.fullName }}</b> · {{ a.phone }}<span class="t-cap" style="color:var(--ink);display:block">{{ a.street }}, {{ a.postalCode }} {{ a.city }}</span></span>
                </label>
              }
            </r-state>
            @if (!adding()) {
              <button type="button" class="r-btn ghost sm" (click)="adding.set(true)">Dodaj nowy adres</button>
            } @else {
              <form class="r-card" (ngSubmit)="addAddress()">
                <div class="g2">
                  <label><span class="r-label">Imię i nazwisko</span><span class="r-input"><input name="fn" autocomplete="name" [(ngModel)]="draft.fullName" required /></span></label>
                  <label><span class="r-label">Telefon</span><span class="r-input"><input name="ph" autocomplete="tel" [(ngModel)]="draft.phone" required /></span></label>
                </div>
                <label style="display:block;margin-top:10px"><span class="r-label">Ulica i numer</span><span class="r-input"><input name="st" autocomplete="street-address" [(ngModel)]="draft.street" required /></span></label>
                <div class="g2" style="margin-top:10px">
                  <label><span class="r-label">Kod pocztowy</span><span class="r-input"><input name="pc" autocomplete="postal-code" [(ngModel)]="draft.postalCode" required /></span></label>
                  <label><span class="r-label">Miejscowość</span><span class="r-input"><input name="ci" autocomplete="address-level2" [(ngModel)]="draft.city" required /></span></label>
                </div>
                <div class="row" style="margin-top:12px"><button type="submit" class="r-btn sm">Zapisz adres</button><button type="button" class="r-btn ghost sm" (click)="adding.set(false)">Anuluj</button></div>
              </form>
            }
          </fieldset>

          @if (placed().length) {
            <div class="t-over">Dostawa</div>
            @for (o of placed(); track o.id) {
              <div style="margin-bottom:6px"><b>{{ o.channel.name }}</b>: {{ o.shipping?.name ?? '—' }}@if (o.shipping?.pickupPoint) { · {{ o.shipping?.pickupPoint }} }</div>
            }
          } @else if (offerId()) {
            <fieldset style="border:0;margin:0;padding:0">
              <legend class="t-over">Sposób dostawy</legend>
              @for (m of methods.value() ?? []; track m.id) {
                <label class="r-opt" [class.on]="methodId() === m.id">
                  <input type="radio" class="sr-only" name="ship" [checked]="methodId() === m.id" (change)="methodId.set(m.id)" />
                  <span class="r-rd" [class.on]="methodId() === m.id" aria-hidden="true"></span>
                  <span class="grow"><b>{{ m.name }}</b><span class="t-cap" style="color:var(--ink);display:block">{{ m.eta }} · {{ m.price | money }}</span></span>
                </label>
                @if (m.needsPickupPoint && methodId() === m.id) {
                  <label class="r-input" style="margin-bottom:8px"><span class="sr-only">Paczkomat</span>
                    <select [ngModel]="pointId()" (ngModelChange)="pointId.set($event)">
                      <option value="">Wybierz paczkomat</option>
                      @for (p of points.value() ?? []; track p.id) { <option [value]="p.id">{{ p.name }} — {{ p.address }}</option> }
                    </select>
                  </label>
                }
              }
            </fieldset>
          } @else {
            <div class="t-over">Dostawa</div>
            @for (s of sellerShipping(); track s.channel) {
              <div class="row" style="margin-bottom:6px;align-items:flex-start">
                <span class="grow"><b>{{ s.channel }}</b>: {{ s.method }}@if (s.point) { · punkt {{ s.point }} }
                  @if (s.missing) { <span class="t-cap dangerc" style="display:block">Wybierz paczkomat w koszyku.</span> }
                </span>
              </div>
            }
            <a routerLink="/koszyk" class="t-cap brandc" style="font-weight:700;display:inline-block;margin-bottom:16px">Zmień dostawę w koszyku</a>
          }

          <r-payment-step [compact]="true" [pending]="pending()" (methodChange)="payMethod.set($event)" (paid)="finish($event)" (rejected)="checkPayment($event)" />
        </div>

        <aside class="r-card sum" aria-label="Podsumowanie">
          <h2 class="t-h3">Podsumowanie</h2>
          @if (placed().length) {
            <p class="t-cap" style="margin:8px 0 0">Zamówienia {{ placedNumbers() }} czekają na płatność.</p>
            @for (o of placed(); track o.id) {
              @for (l of o.lines; track l.offerId) { <div class="t-cap" style="color:var(--ink);margin-top:6px">{{ l.title }} × {{ l.quantity }}</div> }
            }
          } @else if (offerId()) {
            @if (offer.value(); as o) {
              <div class="row" style="margin:12px 0;align-items:flex-start"><div style="width:72px;flex:none"><r-thumb [tone]="o.tone" [placeholder]="o.placeholder" [src]="o.thumbnailUrl" [alt]="o.title" /></div><div class="grow t-cap" style="color:var(--ink)">{{ o.title }} × {{ qty() }}</div></div>
            }
          } @else {
            @for (g of availableGroups(); track g.channel.id) {
              @for (i of g.items; track i.id) { <div class="t-cap" style="color:var(--ink);margin-top:6px">{{ i.title }} × {{ i.quantity }}</div> }
            }
          }
          <div class="row" style="margin-top:8px"><span class="grow muted">Produkty</span>{{ itemsTotal() | money }}</div>
          <div class="row"><span class="grow muted">Dostawa</span>{{ shippingTotal() | money }}</div>
          <hr class="hr" />
          <div class="row"><b class="grow">Razem</b><span class="r-price" style="font-size:22px">{{ total() | money }}</span></div>
          <button type="button" class="r-btn accent block" style="margin-top:14px" [disabled]="busy() || !addressId() || missingPoint() || noItems() || orderClosed() || !!pending()" (click)="pay()">
            {{ busy() ? 'Przetwarzanie…' : noItems() || orderClosed() ? 'Zapłać' : 'Zapłać ' + totalText() }}
          </button>
          @if (payError()) { <p class="t-cap dangerc" role="alert" style="margin-top:6px">{{ payError() }}</p> }
          @if (!addressId()) { <p class="t-cap" style="margin-top:6px">Wybierz adres dostawy.</p> }
          @else if (noItems()) { <p class="t-cap" style="margin-top:6px">Żadna pozycja z koszyka nie jest teraz dostępna.</p> }
          @else if (missingPoint()) { <p class="t-cap" style="margin-top:6px">{{ offerId() ? 'Wybierz paczkomat.' : 'Uzupełnij dostawę powyżej.' }}</p> }
        </aside>
      </div>
    </div>
  `,
})
export class CheckoutPage {
  readonly offerId = input<string | undefined>(undefined);
  readonly qtyParam = input<string | undefined>(undefined, { alias: 'qty' });
  /** Cena uzgodniona w rozmowie: zaakceptowana propozycja (id do serwera, kwota tylko do podglądu; zamówienie liczy serwer). */
  readonly priceOfferId = input<string | undefined>(undefined);
  readonly agreedParam = input<string | undefined>(undefined, { alias: 'agreed' });
  /** Ponowna płatność za złożone zamówienia (?orders=id1,id2), np. po odrzuconej płatności kartą. */
  readonly ordersParam = input<string | undefined>(undefined, { alias: 'orders' });
  private readonly api = inject(Apis);
  private readonly cart = inject(CartStore);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);

  protected readonly qty = computed(() => Math.max(1, Number(this.qtyParam() ?? 1)));
  protected readonly addressId = signal<string | null>(null);
  protected readonly methodId = signal('inpost');
  protected readonly payMethod = signal<PaymentMethodId>('BLIK');
  protected readonly adding = signal(false);
  protected readonly busy = signal(false);
  protected readonly pending = signal<Payment | null>(null);
  /** Powód nieudanej płatności (np. 3 odrzucone kody BLIK); znika przy kolejnej próbie. */
  protected readonly payError = signal<string | null>(null);
  /** Zamówienia złożone na tym ekranie. Gdy płatność się nie uda, „Zapłać” opłaca je ponownie zamiast składać nowe. */
  protected readonly placed = signal<Order[]>([]);
  protected readonly placedNumbers = computed(() => this.placed().map((o) => o.number).join(', '));
  protected draft: AddressInput = { fullName: '', phone: '', street: '', postalCode: '', city: '' };

  protected readonly addresses = apiResource({ stream: () => this.api.identity.listAddresses() });
  protected readonly offer = apiResource({ params: () => this.offerId(), stream: ({ params }) => this.api.catalog.getOffer(params) });
  protected readonly methods = apiResource({
    params: () => {
      const id = this.offerId();
      const ids = id ? [id] : this.availableGroups().flatMap((g) => g.items.map((i) => i.offerId));
      return ids.length ? ids : undefined;
    },
    stream: ({ params }) => this.api.shipping.listShippingMethods(params),
  });
  protected readonly pointId = signal('');
  protected readonly needsPoint = computed(() => !!this.offerId() && !!this.methods.value()?.find((m) => m.id === this.methodId())?.needsPickupPoint);
  /** Z koszyka zamawiane są tylko pozycje dostępne (tak samo liczy order-service). */
  protected readonly availableGroups = computed(() =>
    (this.cartRes.value()?.groups ?? []).map((g) => ({ ...g, items: g.items.filter((i) => i.available !== false) })).filter((g) => g.items.length),
  );
  /** Dostawa wybrana w koszyku dla każdego sprzedawcy; bez wyboru obowiązuje paczkomat, który wymaga punktu. */
  protected readonly sellerShipping = computed(() =>
    this.availableGroups().map((g) => {
      const method = this.methods.value()?.find((m) => m.id === (g.shipping?.methodId ?? 'inpost'));
      const point = g.shipping?.pickupPointId ?? null;
      return { channel: g.channel.name, method: method?.name ?? '…', point, missing: !!method?.needsPickupPoint && !point };
    }),
  );
  protected readonly noItems = computed(() => !this.placed().length && !this.offerId() && !!this.cartRes.value() && !this.availableGroups().length);
  protected readonly missingPoint = computed(() =>
    this.placed().length ? false : this.offerId() ? this.needsPoint() && !this.pointId() : this.sellerShipping().some((s) => s.missing),
  );
  protected readonly points = apiResource({ params: () => (this.needsPoint() ? 'Warszawa' : undefined), stream: ({ params }) => this.api.shipping.listPickupPoints({ city: params }) });
  private readonly existing = apiResource({
    params: () => (this.ordersParam() ?? '').split(',').filter(Boolean),
    stream: ({ params }) => (params.length ? forkJoin(params.map((id) => this.api.order.getOrder(id))) : of([])),
  });
  /** Link z zamówieniami, z których żadne nie czeka już na płatność (anulowane po wygaśnięciu albo opłacone). */
  protected readonly orderClosed = computed(() => {
    const found = this.existing.value();
    return !!found?.length && !this.placed().length && !found.some((o) => o.status === 'Oczekuje na płatność');
  });
  protected readonly cartRes = apiResource({ params: () => (this.offerId() || this.ordersParam() ? undefined : true), stream: () => this.api.cart.getCart() });
  private readonly preview = apiResource({ params: () => (this.offerId() || this.ordersParam() ? undefined : true), stream: () => this.api.cart.previewCheckout() });

  /** „Kup teraz”: niższa z ceny z rozmowy i bieżącej ceny oferty (tak samo liczy order-service). */
  protected readonly unitPrice = computed(() => {
    const catalogPrice = this.offer.value()?.price.amount ?? 0;
    const agreed = Number(this.agreedParam());
    return this.usedPriceOfferId() && agreed > 0 ? Math.min(agreed, catalogPrice || agreed) : catalogPrice;
  });

  /** Serwer odmówił uzgodnionej ceny (wykorzystana, wygasła, odrzucona): dalej liczymy po cenie z oferty. */
  private readonly priceOfferRefused = signal(false);
  protected readonly usedPriceOfferId = computed(() => (this.priceOfferRefused() ? undefined : this.priceOfferId()));

  protected readonly itemsTotal = computed(() =>
    this.placed().length ? pln(this.placed().reduce((sum, o) => sum + (o.itemsTotal?.amount ?? o.total.amount), 0)) : this.offerId() ? pln(this.unitPrice() * this.qty()) : this.preview.value()?.itemsTotal ?? pln(0),
  );
  protected readonly shippingTotal = computed(() =>
    this.placed().length ? pln(this.placed().reduce((sum, o) => sum + (o.shippingTotal?.amount ?? 0), 0)) : this.offerId() ? this.methods.value()?.find((m) => m.id === this.methodId())?.price ?? pln(0) : this.preview.value()?.shippingTotal ?? pln(0),
  );
  protected readonly total = computed(() => pln(this.itemsTotal().amount + this.shippingTotal().amount));
  protected readonly totalText = computed(() => formatMoney(this.total()));

  constructor() {
    effect(() => {
      const orders = this.existing.value()?.filter((o) => o.status === 'Oczekuje na płatność');
      if (orders?.length && !this.placed().length) this.placed.set(orders);
    });
    effect(() => {
      const list = this.addresses.value();
      if (list?.length && !this.addressId()) this.addressId.set((list.find((a) => a.isDefault) ?? list[0]).id);
    });
  }

  protected addAddress(): void {
    this.api.identity.createAddress(this.draft).subscribe({
      next: (a) => {
        this.adding.set(false);
        this.addressId.set(a.id);
        this.addresses.reload();
      },
      error: (e) => this.toast.error(e),
    });
  }

  protected pay(): void {
    const addressId = this.addressId();
    // Blokada działa od razu: `disabled` na przycisku pojawia się dopiero po przerysowaniu, a szybki drugi klik złożyłby drugie zamówienie.
    if (!addressId || this.busy()) return;
    this.busy.set(true);
    this.payError.set(null);
    const offerId = this.offerId();
    // Zamówienia już złożone (np. płatność się nie udała) opłacamy ponownie, zamiast składać nowe.
    const create = this.placed().length
      ? of(this.placed())
      : offerId
      ? this.api.order.createOrder({
          source: 'BUY_NOW',
          offerId,
          quantity: this.qty(),
          priceOfferId: this.usedPriceOfferId(),
          addressId,
          shippingMethodId: this.methodId(),
          pickupPointId: this.needsPoint() ? this.pointId() : null,
        })
      : this.api.order.createOrder({ source: 'CART', addressId });
    create
      .pipe(
        switchMap((orders) => {
          if (!this.placed().length) {
            this.placed.set(orders);
            this.cart.refresh();
          }
          return this.api.payment.createPayment({ referenceType: 'ORDER', referenceId: orders.map((o) => o.id).join(','), method: this.payMethod() });
        }),
      )
      .subscribe({
        next: (payment) => {
          // Przy przekierowaniu przycisk zostaje zablokowany do zmiany strony, żeby szybki drugi klik nie utworzył drugiej płatności.
          const redirecting = payment.status !== 'WAITING_FOR_BLIK' && !!payment.redirectUrl;
          if (!redirecting) this.busy.set(false);
          if (payment.status === 'WAITING_FOR_BLIK') this.pending.set(payment);
          else if (payment.redirectUrl) location.href = payment.redirectUrl;
          else this.finish(payment);
        },
        error: (e) => {
          this.busy.set(false);
          this.toast.error(e);
          if (this.priceOfferId() && !this.placed().length && [404, 409].includes((e as { status?: number })?.status ?? 0)) this.priceOfferRefused.set(true);
        },
      });
  }

  /** Po trzecim odrzuconym kodzie płatność jest nieudana: chowamy pole BLIK, „Zapłać” zaczyna nową płatność za te same zamówienia. */
  protected checkPayment(payment: Payment): void {
    this.api.payment.getPayment(payment.id).subscribe({
      next: (p) => {
        if (p.status === 'WAITING_FOR_BLIK') return;
        this.pending.set(null);
        if (p.status === 'FAILED') this.payError.set(`${p.reason ?? 'Płatność się nie udała.'} Kliknij „Zapłać”, aby spróbować ponownie.`);
      },
      error: () => this.pending.set(null),
    });
  }

  protected finish(payment: Payment): void {
    void this.router.navigate(['/zamowienie/potwierdzenie'], { queryParams: { payment: payment.id, orders: this.placed().map((o) => o.id).join(',') } });
  }
}
