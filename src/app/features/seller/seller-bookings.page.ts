import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { apiResource } from '../../core/api/api-resource';
import { Apis } from '../../core/api/apis';
import type { Availability, Booking, BookingStatus } from '../../core/api/models';
import { ConfirmService } from '../../core/confirm.service';
import { formatMoney } from '../../core/format/format';
import { DateTimePipe, MoneyPipe } from '../../core/format/format.pipes';
import { ToastService } from '../../core/toast.service';
import { Sheet } from '../../ui/sheet';
import { StateView } from '../../ui/state-view';
import { statusClass } from '../profile/status';

const DAYS = ['', 'Poniedziałek', 'Wtorek', 'Środa', 'Czwartek', 'Piątek', 'Sobota', 'Niedziela'];

/**
 * Rezerwacje usługodawcy (booking /seller/bookings, /accept, /decline, /propose-time, /complete)
 * i godziny dostępności usługi (GET/PUT /services/{offerId}/availability; usługi z catalog /offers/mine).
 */
@Component({
  selector: 'r-seller-bookings-page',
  imports: [FormsModule, Sheet, StateView, DateTimePipe, MoneyPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .acts { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 10px; }
    .day { display: grid; grid-template-columns: 140px 1fr 1fr 48px; gap: 8px; align-items: center; min-height: 52px; }
    .day input[type=time] { min-height: 44px; }
  `,
  template: `
    <div class="page">
      <h1 class="t-h1" style="margin-bottom:12px">Rezerwacje</h1>
      <div class="r-tabs" role="tablist">
        <button type="button" role="tab" [class.on]="tab() === 'list'" [attr.aria-selected]="tab() === 'list'" (click)="tab.set('list')">Rezerwacje</button>
        <button type="button" role="tab" [class.on]="tab() === 'availability'" [attr.aria-selected]="tab() === 'availability'" (click)="tab.set('availability')">Godziny dostępności</button>
      </div>

      @if (tab() === 'list') {
        <div class="r-chips" role="radiogroup" aria-label="Status" style="margin:12px 0">
          @for (s of statuses; track s.label) { <button type="button" class="r-chip" role="radio" [class.on]="status() === s.value" [attr.aria-checked]="status() === s.value" (click)="status.set(s.value)">{{ s.label }}</button> }
        </div>
        <r-state [res]="bookings" emptyTitle="Brak rezerwacji" emptyIcon="calendar">
          @for (b of bookings.value()?.items ?? []; track b.id) {
            <article class="r-card" style="margin-bottom:10px">
              <div class="row"><b class="grow">{{ b.offerTitle }}</b><span [class]="'r-status ' + cls(b.status)">{{ b.status }}</span></div>
              <dl class="kv" style="margin-top:8px"><dt>Klient</dt><dd>{{ b.customerName }}</dd><dt>Termin</dt><dd>{{ b.start | dateTime }}</dd><dt>Adres</dt><dd>{{ b.address }}</dd>@if (b.notes) { <dt>Uwagi</dt><dd>{{ b.notes }}</dd> }<dt>Szac. cena</dt><dd>{{ b.estimatedPrice | money }}@if (b.deposit.amount) { (zaliczka {{ b.deposit | money }} wpłacona) }</dd></dl>
              @if (b.status === 'Inny termin') { <p class="t-cap" role="status" style="margin:8px 0 0">Zaproponowałeś {{ b.start | dateTime }}@if (b.requestedStart) { zamiast {{ b.requestedStart | dateTime }}}. Czekamy na odpowiedź klienta.</p> }
              @if (b.status === 'Anulowana' && b.cancelReason) { <p class="t-cap" style="margin:8px 0 0">{{ b.cancelReason }}</p> }
              <div class="acts">
                @if (b.status === 'Oczekuje') { <button type="button" class="r-btn sm" (click)="act(b, 'accept')">Zaakceptuj</button> }
                @if (b.status === 'Oczekuje' || b.status === 'Inny termin') {
                  <button type="button" class="r-btn sm ghost" (click)="proposeFor.set(b); proposeAt = ''">Zaproponuj inny termin</button>
                  <button type="button" class="r-btn sm danger" (click)="act(b, 'decline')">Odrzuć</button>
                }
                @if (b.status === 'Potwierdzona') {
                  <button type="button" class="r-btn sm" (click)="act(b, 'complete')">Oznacz jako wykonane</button>
                  <button type="button" class="r-btn sm danger" (click)="cancel(b)">Anuluj</button>
                }
              </div>
            </article>
          }
        </r-state>
      } @else {
        <div style="margin-top:12px;max-width:640px">
          <label class="r-label" for="svc">Usługa</label>
          <div class="r-input"><select id="svc" name="svc" [ngModel]="serviceId()" (ngModelChange)="serviceId.set($event)">
            @for (s of services(); track s.id) { <option [value]="s.id">{{ s.title }}</option> }
          </select></div>
          @if (!services().length) { <p class="t-cap" style="margin-top:6px">Nie masz jeszcze ofert typu Usługa.</p> }
          <r-state [res]="availability">
            @if (draft(); as a) {
              <div class="t-over" style="margin:16px 0 6px">Godziny pracy</div>
              @for (d of [1, 2, 3, 4, 5, 6, 7]; track d) {
                <div class="day">
                  <span>{{ dayName(d) }}</span>
                  @if (hours(a, d); as h) {
                    <label class="r-input"><span class="sr-only">{{ dayName(d) }} od</span><input type="time" [ngModel]="h.from" (ngModelChange)="setHours(d, $event, h.to)" /></label>
                    <label class="r-input"><span class="sr-only">{{ dayName(d) }} do</span><input type="time" [ngModel]="h.to" (ngModelChange)="setHours(d, h.from, $event)" /></label>
                  } @else {
                    <span class="t-cap" style="grid-column:span 2">Nieczynne</span>
                  }
                  <button type="button" class="r-sw" role="switch" [class.on]="!!hours(a, d)" [attr.aria-checked]="!!hours(a, d)" [attr.aria-label]="dayName(d) + (hours(a, d) ? ' — dostępny' : ' — nieczynny')" (click)="toggleDay(d)"></button>
                </div>
              }
              <label class="r-label" for="slot" style="margin-top:12px">Długość slotu (min)</label>
              <div class="r-input" style="max-width:200px"><input id="slot" type="number" min="15" step="15" [ngModel]="a.slotMinutes" (ngModelChange)="patch({ slotMinutes: +$event })" /></div>
              <button type="button" class="r-btn" style="margin-top:12px" (click)="saveAvailability()">Zapisz dostępność</button>
            }
          </r-state>
        </div>
      }
    </div>
    @if (proposeFor(); as b) {
      <r-sheet title="Zaproponuj inny termin" (closed)="proposeFor.set(null)">
        <p class="t-cap">{{ b.customerName }} · obecnie {{ b.start | dateTime }}</p>
        <label class="r-label" for="nt" style="margin-top:8px">Nowy termin</label>
        <div class="r-input"><input id="nt" type="datetime-local" [(ngModel)]="proposeAt" [min]="minPropose()" /></div>
        <button type="button" class="r-btn block" style="margin-top:12px" [disabled]="!proposeAt" (click)="propose(b)">Wyślij propozycję</button>
      </r-sheet>
    }
  `,
})
export class SellerBookingsPage {
  /** ?usluga=<offerId> — otwiera zakładkę dostępności dla tej usługi. */
  readonly usluga = input<string | undefined>(undefined);
  private readonly api = inject(Apis);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmService);
  protected readonly statuses: { label: string; value: BookingStatus | null }[] = [{ label: 'Wszystkie', value: null }, { label: 'Oczekuje', value: 'Oczekuje' }, { label: 'Inny termin', value: 'Inny termin' }, { label: 'Potwierdzone', value: 'Potwierdzona' }, { label: 'Wykonane', value: 'Wykonana' }, { label: 'Anulowane', value: 'Anulowana' }];
  protected readonly tab = signal<'list' | 'availability'>('list');
  protected readonly status = signal<BookingStatus | null>(null);
  protected readonly proposeFor = signal<Booking | null>(null);
  protected readonly serviceId = signal<string | null>(null);
  protected readonly draft = signal<Availability | null>(null);
  protected proposeAt = '';
  /** Najwcześniejszy termin propozycji: teraz (backend i tak odrzuca przeszłość). */
  protected minPropose(): string {
    const d = new Date(Date.now() - new Date().getTimezoneOffset() * 60_000);
    return d.toISOString().slice(0, 16);
  }
  protected readonly cls = statusClass;

  protected readonly bookings = apiResource({ params: () => ({ status: this.status() }), stream: ({ params }) => this.api.booking.listSellerBookings(params.status) });
  private readonly myOffers = apiResource({ stream: () => this.api.catalog.listAllMyOffers() });
  protected readonly services = computed(() => (this.myOffers.value() ?? []).filter((o) => o.type === 'SERVICE'));
  protected readonly availability = apiResource({ params: () => (this.tab() === 'availability' ? this.serviceId() ?? undefined : undefined), stream: ({ params }) => this.api.booking.getAvailability(params) });

  constructor() {
    effect(() => {
      if (this.usluga()) {
        this.serviceId.set(this.usluga()!);
        this.tab.set('availability');
      } else if (!this.serviceId() && this.services().length) this.serviceId.set(this.services()[0].id);
    });
    effect(() => this.draft.set(this.availability.value() ? structuredClone(this.availability.value()!) : null));
  }

  protected dayName(d: number): string {
    return DAYS[d];
  }

  protected hours(a: Availability, d: number) {
    return a.weekly.find((w) => (w.day === 0 ? 7 : w.day) === d) ?? null;
  }

  protected patch(change: Partial<Availability>): void {
    this.draft.update((a) => (a ? { ...a, ...change } : a));
  }

  protected toggleDay(d: number): void {
    const a = this.draft()!;
    const on = this.hours(a, d);
    this.patch({ weekly: on ? a.weekly.filter((w) => w !== on) : [...a.weekly, { day: d, from: '08:00', to: '16:00' }] });
  }

  protected setHours(d: number, from: string, to: string): void {
    const a = this.draft()!;
    this.patch({ weekly: a.weekly.map((w) => (w === this.hours(a, d) ? { ...w, from, to } : w)) });
  }

  protected saveAvailability(): void {
    this.api.booking.setAvailability(this.serviceId()!, this.draft()!).subscribe({ next: () => this.toast.show('Dostępność zapisana'), error: (e) => this.toast.error(e) });
  }

  protected async act(b: Booking, action: 'accept' | 'decline' | 'complete'): Promise<void> {
    if (action === 'decline') {
      const refund = b.paymentId ? ` Zaliczka ${formatMoney(b.deposit)} wróci do klienta.` : '';
      const ok = await this.confirm.ask({ title: `Odrzucić rezerwację „${b.offerTitle}”?`, message: `Klient dostanie informację o odrzuceniu.${refund}`, confirm: 'Odrzuć rezerwację', cancel: 'Zostaw', danger: true });
      if (!ok) return;
    }
    const label = { accept: 'Rezerwacja potwierdzona', decline: 'Rezerwacja odrzucona', complete: 'Oznaczono jako wykonane — klient dostanie prośbę o opinię' }[action];
    this.api.booking[action](b.id).subscribe({ next: () => (this.toast.show(label), this.bookings.reload()), error: (e) => this.toast.error(e) });
  }

  protected async cancel(b: Booking): Promise<void> {
    const refund = b.paymentId ? ` Zaliczka ${formatMoney(b.deposit)} wróci do klienta.` : '';
    const ok = await this.confirm.ask({ title: `Anulować rezerwację „${b.offerTitle}”?`, message: `Klient dostanie informację o anulowaniu.${refund}`, confirm: 'Anuluj rezerwację', cancel: 'Zostaw', danger: true });
    if (!ok) return;
    this.api.booking.cancelBooking(b.id).subscribe({ next: () => (this.toast.show('Rezerwacja anulowana, zaliczka wraca do klienta'), this.bookings.reload()), error: (e) => this.toast.error(e) });
  }

  protected propose(b: Booking): void {
    this.api.booking.proposeTime(b.id, new Date(this.proposeAt).toISOString()).subscribe({
      next: () => (this.proposeFor.set(null), this.toast.show('Propozycja terminu wysłana'), this.bookings.reload()),
      error: (e) => this.toast.error(e),
    });
  }
}
