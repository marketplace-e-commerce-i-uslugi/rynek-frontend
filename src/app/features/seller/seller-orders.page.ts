import { ChangeDetectionStrategy, ChangeDetectorRef, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { switchMap } from 'rxjs';
import { apiResource } from '../../core/api/api-resource';
import { Apis } from '../../core/api/apis';
import type { Order, OrderStatus } from '../../core/api/models';
import { DateTimePipe, MoneyPipe, ShortDatePipe } from '../../core/format/format.pipes';
import { ConfirmService } from '../../core/confirm.service';
import { formatMoney } from '../../core/format/format';
import { describeError } from '../../core/http/api-error';
import { ToastService } from '../../core/toast.service';
import { Icon } from '../../ui/icon';
import { Sheet } from '../../ui/sheet';
import { StateView } from '../../ui/state-view';
import { statusClass } from '../profile/status';

/**
 * Zamówienia sprzedawcy: order /seller/orders?status=, /ship, /status, /orders/{id}/timeline;
 * shipping: POST /shipments (etykieta PDF; numer przesyłki trafia do zamówienia), GET /label, /tracking; payment: POST /payments/{id}/refund.
 * Gdy przewoźnik odbierze paczkę, zamówienie samo przechodzi na „W drodze”, a po doręczeniu na „Zrealizowane”.
 * Statusy: Do wysłania → W drodze → Zrealizowane. Niewysłane zamówienie sprzedawca anuluje (pieniądze wracają same),
 * za wysłane albo zrealizowane zwraca środki.
 */
@Component({
  selector: 'r-seller-orders-page',
  imports: [FormsModule, Icon, Sheet, StateView, MoneyPipe, ShortDatePipe, DateTimePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .acts { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 10px; }
    .tl { list-style: none; margin: 8px 0 0; padding: 0; display: grid; gap: 4px; }
    .ret { margin-top: 10px; padding: 10px 12px; border-radius: 12px; background: var(--surface-muted); display: grid; gap: 2px; }
  `,
  template: `
    <div class="page">
      <h1 class="t-h1" style="margin-bottom:12px">Zamówienia</h1>
      <div class="r-chips" role="radiogroup" aria-label="Status" style="margin-bottom:12px">
        @for (s of statuses; track s.label) { <button type="button" class="r-chip" role="radio" [class.on]="status() === s.value" [attr.aria-checked]="status() === s.value" (click)="status.set(s.value)">{{ s.label }}</button> }
      </div>
      <r-state [res]="orders" emptyTitle="Brak zamówień" emptyIcon="box">
        @for (o of orders.value()?.items ?? []; track o.id) {
          <article class="r-card" style="margin-bottom:10px">
            <div class="row"><b class="grow">{{ o.number }} · {{ o.buyerName }}</b><span [class]="'r-status ' + cls(o.status)">{{ o.status }}</span></div>
            <div class="t-cap">{{ o.createdAt | shortDate }} · {{ o.total | money }}</div>
            @for (l of o.lines; track l.offerId) { <div>{{ l.title }} × {{ l.quantity }}</div> }
            @if (o.returnRequest; as r) {
              <div class="ret" role="status">
                <div class="row"><b class="grow">Zwrot: {{ r.status }}</b><span class="t-cap">{{ (r.requestedAt ?? r.decidedAt) | shortDate }}</span></div>
                @if (r.reason) { <div class="t-cap">Powód kupującego: {{ r.reason }}</div> } @else { <div class="t-cap">Zwrot z Twojej inicjatywy.</div> }
                @if (r.status === 'Zgłoszony') { <div class="t-cap">Przyjmij zwrot przyciskiem „Zwróć środki” albo odrzuć go z uzasadnieniem.</div> }
                @if (r.status === 'Odrzucony') { <div class="t-cap">Twoje uzasadnienie: {{ r.decision }}</div> }
              </div>
            }
            <div class="acts">
              @if (o.status === 'Do wysłania' && !o.shipmentId && o.shipping?.methodId !== 'pickup') {
                <button type="button" class="r-btn sm" (click)="openShip(o)"><r-icon name="box" [size]="16" />Utwórz etykietę</button>
              }
              @if (o.status === 'Do wysłania') {
                <button type="button" class="r-btn sm" (click)="openShip(o)"><r-icon name="truck" [size]="16" />{{ o.shipping?.methodId === 'pickup' ? 'Przekaż do odbioru' : 'Oznacz jako wysłane' }}</button>
              }
              @if (o.status === 'W drodze' && o.shipping?.methodId === 'pickup' && o.returnRequest?.status !== 'Pieniądze zwrócone') { <button type="button" class="r-btn sm" (click)="setStatus(o, 'Zrealizowane')">Oznacz jako zrealizowane</button> }
              @if (o.returnRequest?.status === 'Pieniądze zwrócone') { <span class="r-status warn">Pieniądze zwrócone kupującemu</span> }
              @else if (o.status === 'W drodze' && o.shipping?.methodId !== 'pickup') { <span class="t-cap">Zrealizuje się po doręczeniu przez przewoźnika.</span> }
              @if (o.shipmentId) {
                <button type="button" class="r-btn sm ghost" (click)="label(o)">Pobierz etykietę</button>
                <button type="button" class="r-btn sm ghost" (click)="track.set(track() === o.shipmentId ? null : o.shipmentId)">Śledzenie</button>
              }
              @if (o.status === 'Do wysłania') { <button type="button" class="r-btn sm danger" style="margin-left:auto" (click)="cancel(o)">Anuluj i zwróć środki</button> }
              @if (o.returnRequest?.status === 'Zgłoszony') { <button type="button" class="r-btn sm ghost" style="margin-left:auto" (click)="rejectFor.set(o)">Odrzuć zwrot</button> }
              @if ((o.status === 'W drodze' || o.status === 'Zrealizowane') && o.paymentId && o.returnRequest?.status !== 'Pieniądze zwrócone') { <button type="button" class="r-btn sm danger" [style.margin-left]="o.returnRequest?.status === 'Zgłoszony' ? null : 'auto'" (click)="refund(o)">Zwróć środki</button> }
            </div>
            @if (track() && track() === o.shipmentId) {
              <ol class="tl">@for (e of tracking.value() ?? []; track e.at) { <li class="t-cap"><b style="color:var(--ink)">{{ e.status }}</b> · {{ e.at | dateTime }}@if (e.location) { · {{ e.location }} }</li> }</ol>
              @if (simulator(o.shipmentId); as url) { <a class="t-cap brandc" [href]="url" target="_blank" rel="noopener">Symulator przewoźnika (środowisko testowe)</a> }
            }
          </article>
        }
      </r-state>
    </div>
    @if (rejectFor(); as o) {
      <r-sheet title="Odrzuć zwrot" (closed)="rejectFor.set(null)">
        <p class="t-cap">{{ o.number }} · {{ o.buyerName }}</p>
        <p class="t-cap">Powód kupującego: {{ o.returnRequest?.reason }}</p>
        <label class="r-label" for="rj" style="margin-top:12px">Uzasadnienie dla kupującego</label>
        <div class="r-input area"><textarea id="rj" name="rj" [(ngModel)]="rejectReason"></textarea></div>
        <button type="button" class="r-btn block" style="margin-top:12px" [disabled]="!rejectReason.trim()" (click)="rejectReturn(o)">Odrzuć zwrot</button>
      </r-sheet>
    }
    @if (shipFor(); as o) {
      <r-sheet [title]="o.shipping?.methodId === 'pickup' ? 'Odbiór osobisty' : 'Wysyłka zamówienia'" (closed)="shipFor.set(null)">
        <p class="t-cap">{{ o.number }} · {{ o.buyerName }}</p>
        @if (o.shipping?.methodId === 'pickup') {
          <p class="t-cap" style="margin-top:12px">Kupujący odbiera zamówienie osobiście. Po przekazaniu zamówienia oznacz je jako zrealizowane.</p>
        } @else if (o.shipmentId) {
          <p class="t-cap" style="margin-top:12px">Przesyłka {{ o.trackingNumber }} jest już utworzona. Etykietę pobierzesz przyciskiem „Pobierz etykietę”.</p>
        } @else {
          <fieldset style="border:0;margin:12px 0 0;padding:0">
            <legend class="t-over" style="margin-bottom:6px">Przewoźnik</legend>
            @for (c of carriersFor(o); track c) {
              <label class="r-check-row"><input type="radio" class="sr-only" name="carrier" [checked]="carrier() === c" (change)="carrier.set(c)" /><span class="r-rd" [class.on]="carrier() === c" aria-hidden="true"></span>{{ c }}</label>
            }
            @if (o.shipping?.pickupPointId) { <p class="t-cap">Kupujący wybrał {{ o.shipping?.pickupPoint }}, więc nadajesz przez InPost.</p> }
          </fieldset>
          <button type="button" class="r-btn secondary block" style="margin-top:8px" [disabled]="labelBusy()" (click)="createLabel(o)">Utwórz przesyłkę i etykietę</button>
        }
        @if (o.shipping?.methodId !== 'pickup') {
          <label class="r-label" for="trk" style="margin-top:12px">Numer przesyłki</label>
          <div class="r-input"><input id="trk" name="trk" [(ngModel)]="trackingNumber" /></div>
        }
        <button type="button" class="r-btn block" style="margin-top:12px" [disabled]="!trackingNumber.trim()" (click)="ship(o)">{{ o.shipping?.methodId === 'pickup' ? 'Przekaż do odbioru' : 'Oznacz jako wysłane' }}</button>
      </r-sheet>
    }
  `,
})
export class SellerOrdersPage {
  private readonly api = inject(Apis);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmService);
  private readonly cdr = inject(ChangeDetectorRef);
  protected readonly statuses: { label: string; value: OrderStatus | null }[] = [{ label: 'Wszystkie', value: null }, { label: 'Do zapłaty', value: 'Oczekuje na płatność' }, { label: 'Do wysłania', value: 'Do wysłania' }, { label: 'W drodze', value: 'W drodze' }, { label: 'Zrealizowane', value: 'Zrealizowane' }];
  protected readonly carriers = ['InPost', 'DPD', 'DHL', 'Poczta Polska'];
  protected readonly status = signal<OrderStatus | null>(null);
  protected readonly shipFor = signal<Order | null>(null);
  protected readonly labelBusy = signal(false);
  protected readonly rejectFor = signal<Order | null>(null);
  protected rejectReason = '';
  protected readonly carrier = signal('InPost');
  protected readonly track = signal<string | null>(null);
  protected trackingNumber = '';
  protected readonly cls = statusClass;

  protected readonly orders = apiResource({ params: () => ({ status: this.status() }), stream: ({ params }) => this.api.order.listSellerOrders(params.status) });
  protected readonly tracking = apiResource({ params: () => this.track() ?? undefined, stream: ({ params }) => this.api.shipping.getTracking(params) });

  /** Arkusz wysyłki: numer z przesyłki tego zamówienia albo pusty, nigdy z poprzednio otwartego zamówienia. */
  protected openShip(o: Order): void {
    // Odbiór osobisty nie ma przesyłki: backend wymaga niepustego numeru, więc wpisujemy stały znacznik.
    this.trackingNumber = o.trackingNumber ?? (o.shipping?.methodId === 'pickup' ? 'odbiór osobisty' : '');
    this.shipFor.set(o);
  }

  /** Paczkomat tylko przez InPost; przy kurierze dowolny przewoźnik. */
  protected carriersFor(o: Order): string[] {
    return o.shipping?.pickupPointId ? ['InPost'] : this.carriers;
  }

  protected simulator(shipmentId: string | null | undefined): string | null {
    return shipmentId ? this.api.shipping.simulatorUrl(shipmentId) : null;
  }

  /** Etykieta PDF; numer przesyłki trafia do formularza i do zamówienia (lista się odświeża, pojawia się „Pobierz etykietę”). */
  protected createLabel(o: Order): void {
    const carrier = this.carriersFor(o).includes(this.carrier()) ? this.carrier() : this.carriersFor(o)[0];
    this.labelBusy.set(true);
    this.api.shipping
      .createShipment(o.id, carrier)
      .pipe(switchMap((s) => ((this.trackingNumber = s.trackingNumber), this.api.shipping.getLabel(s.id))))
      .subscribe({
        next: (res) => {
          this.labelBusy.set(false);
          // OnPush: numer przesyłki wpisany w callbacku trzeba oznaczyć do odświeżenia pola.
          this.cdr.markForCheck();
          this.download(res.body, `etykieta-${o.number.replace('#', '')}.pdf`);
          this.toast.show(`Etykieta ${carrier} gotowa`);
          this.orders.reload();
        },
        error: (e) => (this.labelBusy.set(false), this.toast.error(e)),
      });
  }

  protected ship(o: Order): void {
    this.api.order.markShipped(o.id, this.trackingNumber.trim()).subscribe({
      next: () => {
        this.shipFor.set(null);
        this.trackingNumber = '';
        this.toast.show(o.shipping?.methodId === 'pickup' ? `${o.number}: przekazane do odbioru` : `${o.number}: w drodze`);
        this.orders.reload();
      },
      error: (e) => this.toast.error(e),
    });
  }

  protected setStatus(o: Order, status: OrderStatus): void {
    this.api.order.changeStatus(o.id, status).subscribe({ next: () => (this.toast.show(`${o.number}: ${status}`), this.orders.reload()), error: (e) => this.toast.error(e) });
  }

  protected label(o: Order): void {
    if (!o.shipmentId) return;
    this.api.shipping.getLabel(o.shipmentId).subscribe({ next: (res) => this.download(res.body, `etykieta-${o.number.replace('#', '')}.pdf`), error: (e) => this.toast.error(e) });
  }

  protected async cancel(o: Order): Promise<void> {
    const ok = await this.confirm.ask({ title: `Anulować zamówienie ${o.number}?`, message: `Nie wysyłaj paczki. Kupujący dostanie zwrot ${formatMoney(o.total)}, a produkty wrócą do sprzedaży.`, confirm: 'Anuluj i zwróć środki', danger: true });
    if (ok) this.api.order.changeStatus(o.id, 'Anulowane').subscribe({ next: () => (this.toast.show(`${o.number}: anulowane, środki wracają do kupującego`), this.orders.reload()), error: (e) => this.toast.error(e) });
  }

  protected rejectReturn(o: Order): void {
    this.api.order.rejectReturn(o.id, this.rejectReason.trim()).subscribe({
      next: () => {
        this.rejectFor.set(null);
        this.rejectReason = '';
        this.toast.show(`${o.number}: zwrot odrzucony`);
        this.orders.reload();
      },
      error: (e) => this.toast.error(e),
    });
  }

  /** Cała pozostała kwota; backend odpowiada 409, gdy pieniądze za to zamówienie już wróciły. Przy zgłoszonym zwrocie to jego przyjęcie. */
  protected async refund(o: Order): Promise<void> {
    if (!o.paymentId) return;
    const ok = await this.confirm.ask({ title: 'Zwrócić środki?', message: `Kupujący dostanie zwrot całej kwoty za ${o.number}: ${formatMoney(o.total)}.`, confirm: 'Zwróć środki', danger: true });
    if (!ok) return;
    this.api.payment.refund(o.paymentId, o.id).subscribe({
      next: (p) => (this.toast.show(`Zwrócono ${formatMoney(p.refunded ?? o.total)}`), this.orders.reload()),
      // 409 („już zwrócone”, „nie zostało jeszcze wysłane”): sama treść z serwera, bez tytułu „Nie udało się zapisać”.
      error: (e) => (describeError(e).status === 409 ? this.toast.show(describeError(e).detail, 'error') : this.toast.error(e)),
    });
  }

  private download(blob: Blob | null, name: string): void {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.click();
    URL.revokeObjectURL(url);
  }
}
