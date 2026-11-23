import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { apiResource } from '../../core/api/api-resource';
import { Apis } from '../../core/api/apis';
import type { Order, OrderStatus } from '../../core/api/models';
import { DateTimePipe, MoneyPipe, ShortDatePipe } from '../../core/format/format.pipes';
import { ConfirmService } from '../../core/confirm.service';
import { formatMoney } from '../../core/format/format';
import { ToastService } from '../../core/toast.service';
import { Icon } from '../../ui/icon';
import { PageHeader } from '../../ui/page-header';
import { Sheet } from '../../ui/sheet';
import { StateView } from '../../ui/state-view';
import { statusClass } from './status';

/**
 * Moje zamówienia (order /orders/mine, /orders/{id}, /timeline, /cancel, /returns), śledzenie (shipping /tracking),
 * opinia po zakupie (engagement POST /orders/{id}/review). Statusy zawsze słowem.
 */
@Component({
  selector: 'r-orders-page',
  imports: [FormsModule, RouterLink, Icon, PageHeader, StateView, Sheet, MoneyPipe, ShortDatePipe, DateTimePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .ret { margin-top: 10px; padding: 10px 12px; border-radius: 12px; background: var(--surface-muted); display: grid; gap: 2px; }
    .timeline { list-style: none; margin: 8px 0 0; padding: 0; display: grid; gap: 6px; }
    .timeline li { display: flex; gap: 8px; align-items: center; }
    .stars { display: flex; gap: 4px; }
    .stars button { border: 0; background: none; cursor: pointer; font-size: 28px; line-height: 1; color: var(--line-strong); min-width: 44px; min-height: 44px; }
    .stars button.on { color: var(--star); }
  `,
  template: `
    <div class="page narrow">
      <r-page-header title="Moje zamówienia" [large]="true" />
      <div class="r-chips" role="radiogroup" aria-label="Status" style="margin-bottom:12px">
        @for (s of statuses; track s.label) {
          <button type="button" class="r-chip" role="radio" [class.on]="status() === s.value" [attr.aria-checked]="status() === s.value" (click)="status.set(s.value)">{{ s.label }}</button>
        }
      </div>
      <r-state [res]="orders" emptyTitle="Brak zamówień" emptyText="Gdy coś kupisz, zamówienie pojawi się tutaj." emptyIcon="box">
        @for (o of orders.value()?.items ?? []; track o.id) {
          <article class="r-card" style="margin-bottom:10px">
            <div class="row"><b class="grow">{{ o.number }} · {{ o.channel.name }}</b><span [class]="'r-status ' + cls(o.status)">{{ o.status }}</span></div>
            <div class="t-cap">{{ o.createdAt | shortDate }} · {{ o.total | money }}</div>
            @for (l of o.lines; track l.offerId) { <div style="margin-top:4px"><a [routerLink]="['/oferta', l.offerId]">{{ l.title }}</a> × {{ l.quantity }}</div> }
            <div class="row wrap-row" style="margin-top:10px;gap:8px">
              <button type="button" class="r-btn sm ghost" (click)="toggle(o)" [attr.aria-expanded]="open() === o.id">{{ open() === o.id ? 'Zwiń' : 'Szczegóły' }}</button>
              @if (o.status === 'Oczekuje na płatność') { <a class="r-btn sm" routerLink="/zamowienie" [queryParams]="{ orders: o.id }">Zapłać</a> }
              @if (o.status === 'Oczekuje na płatność' || o.status === 'Do wysłania') { <button type="button" class="r-btn sm danger" (click)="cancel(o)">Anuluj</button> }
              @if (o.status === 'Zrealizowane') {
                @if (!o.returnRequest) { <button type="button" class="r-btn sm ghost" (click)="returnFor.set(o)">Zgłoś zwrot</button> }
                @if (!o.reviewed) { <button type="button" class="r-btn sm" (click)="reviewFor.set(o); rating.set(0)">Wystaw opinię</button> }
              }
            </div>
            @if (o.returnRequest; as r) {
              <div class="ret" role="status">
                <div class="row"><b class="grow">Zwrot: {{ r.status }}</b><span class="t-cap">{{ (r.requestedAt ?? r.decidedAt) | shortDate }}</span></div>
                @if (r.reason) { <div class="t-cap">Twój powód: {{ r.reason }}</div> }
                @if (r.status === 'Zgłoszony') { <div class="t-cap">Sprzedawca odpowie na zgłoszenie. Odeślij produkt dopiero po jego decyzji.</div> }
                @if (r.status === 'Odrzucony') { <div class="t-cap">Sprzedawca: {{ r.decision }}</div> }
                @if (r.status === 'Pieniądze zwrócone') { <div class="t-cap">{{ !r.reason ? 'Sprzedawca zwrócił Ci pieniądze za to zamówienie.' : r.decision ? 'Sprzedawca najpierw odrzucił zgłoszenie, ale potem oddał pieniądze.' : 'Sprzedawca przyjął zwrot i oddał pieniądze.' }}</div> }
              </div>
            }
            @if (open() === o.id) {
              <div style="margin-top:10px">
                <div class="t-over">Pozycje</div>
                @for (l of o.lines; track l.offerId) { <div class="row"><span class="grow">{{ l.title }} × {{ l.quantity }}</span>{{ l.unitPrice | money }}</div> }
                @if (o.shippingTotal) { <div class="row"><span class="grow muted">Dostawa</span>{{ o.shippingTotal | money }}</div> }
                <div class="row"><b class="grow">Razem</b><b>{{ o.total | money }}</b></div>
                @if (o.shipping) {
                  <div class="t-over" style="margin-top:10px">Dostawa</div>
                  <div>{{ o.shipping.name }}@if (o.shipping.pickupPoint) { · {{ o.shipping.pickupPoint }} }</div>
                  @if (o.trackingNumber) { <div class="t-cap">Numer przesyłki: {{ o.trackingNumber }}</div> }
                }
                @if (o.shippingAddress; as a) {
                  <div class="t-over" style="margin-top:10px">Adres</div>
                  <div class="t-cap" style="color:var(--ink)">{{ a.fullName }} · {{ a.phone }}<br />{{ a.street }}, {{ a.postalCode }} {{ a.city }}</div>
                }
                <div class="t-over" style="margin-top:10px">Historia</div>
                <ol class="timeline">
                  @for (t of timeline.value() ?? []; track t.status) { <li><r-icon name="check" [size]="16" tone="brandc" /><b>{{ t.status }}</b><span class="t-cap">{{ t.at | dateTime }}</span></li> }
                </ol>
                @if (o.shipmentId) {
                  <div class="t-over" style="margin-top:10px">Przesyłka</div>
                  <ol class="timeline">
                    @for (e of tracking.value() ?? []; track e.at) { <li><r-icon name="truck" [size]="16" /><span>{{ e.status }}</span><span class="t-cap">{{ e.at | dateTime }}@if (e.location) { · {{ e.location }} }</span></li> }
                  </ol>
                }
              </div>
            }
          </article>
        }
      </r-state>
    </div>

    @if (reviewFor(); as o) {
      <r-sheet title="Opinia o zakupie" (closed)="reviewFor.set(null)">
        <p class="t-cap">{{ o.channel.name }} · {{ o.lines[0]?.title }}</p>
        <div class="stars" role="radiogroup" aria-label="Ocena" style="margin:8px 0">
          @for (n of [1, 2, 3, 4, 5]; track n) { <button type="button" role="radio" [class.on]="n <= rating()" [attr.aria-checked]="n === rating()" [attr.aria-label]="n + ' na 5'" (click)="rating.set(n)">★</button> }
        </div>
        <label class="r-label" for="rv">Komentarz</label>
        <div class="r-input area"><textarea id="rv" name="rv" [(ngModel)]="reviewText" placeholder="Jak przebiegł zakup?"></textarea></div>
        <button type="button" class="r-btn block" style="margin-top:12px" (click)="review(o)">Opublikuj opinię</button>
      </r-sheet>
    }
    @if (returnFor(); as o) {
      <r-sheet title="Zgłoś zwrot" (closed)="returnFor.set(null)">
        <p class="t-cap" style="margin:0 0 10px">Masz 14 dni od doręczenia. Sprzedawca przyjmie zwrot i odda pieniądze albo odrzuci go z uzasadnieniem.</p>
        <label class="r-label" for="rr">Powód zwrotu</label>
        <div class="r-input area"><textarea id="rr" name="rr" [(ngModel)]="returnReason"></textarea></div>
        <button type="button" class="r-btn block" style="margin-top:12px" [disabled]="!returnReason.trim()" (click)="requestReturn(o)">Wyślij zgłoszenie</button>
      </r-sheet>
    }
  `,
})
export class OrdersPage {
  private readonly api = inject(Apis);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmService);
  protected readonly statuses: { label: string; value: OrderStatus | null }[] = [
    { label: 'Wszystkie', value: null }, { label: 'Do zapłaty', value: 'Oczekuje na płatność' }, { label: 'Do wysłania', value: 'Do wysłania' }, { label: 'W drodze', value: 'W drodze' }, { label: 'Zrealizowane', value: 'Zrealizowane' },
  ];
  protected readonly status = signal<OrderStatus | null>(null);
  protected readonly open = signal<string | null>(null);
  protected readonly reviewFor = signal<Order | null>(null);
  protected readonly returnFor = signal<Order | null>(null);
  protected readonly rating = signal(0);
  protected reviewText = '';
  protected returnReason = '';
  protected readonly cls = statusClass;

  protected readonly orders = apiResource({ params: () => this.status(), stream: ({ params }) => this.api.order.listMyOrders(params) });
  private readonly openOrder = apiResource({ params: () => this.open() ?? undefined, stream: ({ params }) => this.api.order.getOrder(params) });
  protected readonly timeline = apiResource({ params: () => this.open() ?? undefined, stream: ({ params }) => this.api.order.getTimeline(params) });
  protected readonly tracking = apiResource({ params: () => this.openOrder.value()?.shipmentId ?? undefined, stream: ({ params }) => this.api.shipping.getTracking(params) });

  protected toggle(o: Order): void {
    this.open.set(this.open() === o.id ? null : o.id);
  }

  protected async cancel(o: Order): Promise<void> {
    const paid = o.status === 'Do wysłania';
    const message = paid ? `Sprzedawca nie wyśle paczki, a ${formatMoney(o.total)} wróci na Twoje konto.` : 'Sprzedawca nie wyśle paczki, a produkty wrócą do sprzedaży.';
    const ok = await this.confirm.ask({ title: `Anulować zamówienie ${o.number}?`, message, confirm: 'Anuluj zamówienie', danger: true });
    if (!ok) return;
    const done = paid ? `Zamówienie ${o.number} anulowane. Zwrot pieniędzy jest w drodze.` : `Zamówienie ${o.number} anulowane`;
    this.api.order.cancelOrder(o.id).subscribe({ next: () => (this.toast.show(done), this.orders.reload()), error: (e) => this.toast.error(e) });
  }

  protected review(o: Order): void {
    if (this.rating() < 1) {
      this.toast.show('Wybierz ocenę od 1 do 5 gwiazdek.', 'error');
      return;
    }
    this.api.engagement.reviewOrder(o.id, { rating: this.rating(), text: this.reviewText }).subscribe({
      next: () => {
        this.reviewFor.set(null);
        this.reviewText = '';
        this.toast.show('Dziękujemy za opinię');
        this.orders.reload();
      },
      error: (e) => this.toast.error(e),
    });
  }

  protected requestReturn(o: Order): void {
    this.api.order.requestReturn(o.id, this.returnReason).subscribe({
      next: () => {
        this.returnFor.set(null);
        this.returnReason = '';
        this.toast.show('Zgłoszenie zwrotu wysłane do sprzedawcy');
        this.orders.reload();
      },
      error: (e) => this.toast.error(e),
    });
  }
}
