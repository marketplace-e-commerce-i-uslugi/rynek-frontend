import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { of, switchMap } from 'rxjs';
import { apiResource } from '../../core/api/api-resource';
import { Apis } from '../../core/api/apis';
import type { Booking, Payment, PaymentMethodId } from '../../core/api/models';
import { formatMoney, pln } from '../../core/format/format';
import { DateTimePipe, MoneyPipe } from '../../core/format/format.pipes';
import { ToastService } from '../../core/toast.service';
import { BookingCalendar } from '../../ui/booking-calendar';
import { PageHeader } from '../../ui/page-header';
import { StateView } from '../../ui/state-view';
import { Thumb } from '../../ui/thumb';
import { PaymentStep } from './payment-step';

/**
 * Screen08 Rezerwacja usługi: termin (booking /slots), adres i uwagi, szacowana cena, zaliczka (np. 20%).
 * booking: POST /bookings (Idempotency-Key, krótkie przetrzymanie slotu); payment: POST /payments (BOOKING), /blik.
 * ?rezerwacja=<id>: zaliczka dla istniejącej rezerwacji („Czeka na zaliczkę”), bez tworzenia nowej.
 */
@Component({
  selector: 'r-booking-checkout-page',
  imports: [FormsModule, PageHeader, StateView, Thumb, BookingCalendar, PaymentStep, MoneyPipe, DateTimePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .layout { display: grid; gap: 24px; align-items: start; }
    @media (min-width: 900px) { .layout { grid-template-columns: minmax(0, 1fr) 300px; } .sum { position: sticky; top: 80px; } }
    .kv { grid-template-columns: 110px 1fr; }
  `,
  template: `
    <div class="page medium">
      <r-page-header title="Rezerwacja i płatność" [large]="true" />
      <r-state [res]="offer">
        @if (offer.value(); as o) {
          <div class="layout">
            <div>
              <div class="r-card" style="padding:12px">
                <div class="row" style="align-items:flex-start"><div style="width:84px;flex:none"><r-thumb [tone]="o.tone" [placeholder]="o.placeholder" /></div>
                  <div class="grow"><div class="r-title">{{ o.title }}</div><div class="r-meta">{{ o.channel.name }}</div></div></div>
              </div>
              <div class="section"><r-booking-calendar title="Termin" [slots]="slots.value() ?? []" [(month)]="month" [(selectedSlot)]="start" /></div>
              <div class="section">
                <label class="r-label" for="addr">Adres wykonania usługi</label>
                <div class="r-input"><input id="addr" name="addr" autocomplete="street-address" [(ngModel)]="address" placeholder="ul. Przykładowa 5, Warszawa" /></div>
                <label class="r-label" for="notes" style="margin-top:12px">Uwagi dla usługodawcy</label>
                <div class="r-input area"><textarea id="notes" name="notes" [(ngModel)]="notes" placeholder="np. metraż, piętro, dostęp do parkingu"></textarea></div>
              </div>
              <r-payment-step [pending]="pending()" (methodChange)="payMethod.set($event)" (paid)="finish()" />
            </div>
            <aside class="r-card sum" aria-label="Podsumowanie rezerwacji">
              <dl class="kv">
                <dt>Termin</dt><dd>{{ start() ? (start() | dateTime) : 'Wybierz w kalendarzu' }}</dd>
                <dt>Adres</dt><dd>{{ address || '—' }}</dd>
                <dt>Szac. cena</dt><dd>{{ estimate() | money }}</dd>
              </dl>
              <hr class="hr" />
              @if (depositPercent() > 0) {
                <div class="row"><b class="grow">Zaliczka teraz ({{ depositPercent() }}%)</b><span class="r-price" style="font-size:20px">{{ deposit() | money }}</span></div>
                <p class="t-cap">Reszta po wykonaniu usługi.</p>
              } @else {
                <p class="t-cap">Płatność po wykonaniu usługi — bez zaliczki.</p>
              }
              <button type="button" class="r-btn accent block" style="margin-top:14px" [disabled]="!start() || !address.trim() || busy() || !!pending()" (click)="book()">
                {{ depositPercent() > 0 ? 'Zarezerwuj i zapłać ' + depositText() : 'Zarezerwuj termin' }}
              </button>
            </aside>
          </div>
        }
      </r-state>
    </div>
  `,
})
export class BookingCheckoutPage {
  readonly offerId = input.required<string>();
  readonly startParam = input<string | undefined>(undefined, { alias: 'start' });
  readonly bookingParam = input<string | undefined>(undefined, { alias: 'rezerwacja' });
  private readonly api = inject(Apis);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);

  protected readonly start = signal<string | null>(null);
  protected readonly month = signal(new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  protected readonly payMethod = signal<PaymentMethodId>('BLIK');
  protected readonly busy = signal(false);
  protected readonly pending = signal<Payment | null>(null);
  private booking: Booking | null = null;
  private paymentId: string | undefined;
  protected address = '';
  protected notes = '';

  protected readonly offer = apiResource({ params: () => this.offerId(), stream: ({ params }) => this.api.catalog.getOffer(params) });
  private readonly addresses = apiResource({ stream: () => this.api.identity.listAddresses() });
  private readonly existing = apiResource({ params: () => this.bookingParam(), stream: ({ params }) => this.api.booking.getBooking(params) });
  protected readonly slots = apiResource({
    params: () => ({ id: this.offerId(), month: this.month() }),
    stream: ({ params }) => this.api.booking.listFreeSlots(params.id, params.month.toISOString(), new Date(params.month.getFullYear(), params.month.getMonth() + 1, 0, 23, 59).toISOString()),
  });

  protected readonly depositPercent = computed(() => this.offer.value()?.service?.depositPercent ?? 0);
  /** Jak w booking-service: przy cenie za godzinę cena „od” razy czas usługi, w innych jednostkach cena „od”. */
  protected readonly estimate = computed(() => {
    const b = this.existing.value();
    if (b) return b.estimatedPrice;
    const s = this.offer.value()?.service;
    if (!s) return pln(0);
    return pln(s.unit.trim().toLowerCase().startsWith('godz') ? Math.round((s.priceFrom.amount * s.durationMin) / 60) : s.priceFrom.amount);
  });
  protected readonly deposit = computed(() => this.existing.value()?.deposit ?? pln(Math.round((this.estimate().amount * this.depositPercent()) / 100)));
  protected readonly depositText = computed(() => formatMoney(this.deposit()));

  constructor() {
    effect(() => {
      const s = this.startParam();
      if (s) {
        this.start.set(s);
        const d = new Date(s);
        this.month.set(new Date(d.getFullYear(), d.getMonth(), 1));
      }
    });
    effect(() => {
      const a = this.addresses.value()?.find((x) => x.isDefault) ?? this.addresses.value()?.[0];
      if (a && !this.address) this.address = `${a.street}, ${a.city}`;
    });
    effect(() => {
      const b = this.existing.value();
      if (b) {
        this.booking = b;
        this.start.set(b.start);
        this.address = b.address;
        this.notes = b.notes ?? '';
        const d = new Date(b.start);
        this.month.set(new Date(d.getFullYear(), d.getMonth(), 1));
      }
    });
  }

  protected book(): void {
    const start = this.start();
    if (!start || this.busy()) return;
    this.busy.set(true);
    const existing = this.existing.value();
    (existing ? of(existing) : this.api.booking.createBooking({ offerId: this.offerId(), start, address: this.address.trim(), notes: this.notes.trim() || undefined }))
      .pipe(
        switchMap((booking) => {
          this.booking = booking;
          return booking.deposit.amount > 0
            ? this.api.payment.createPayment({ referenceType: 'BOOKING', referenceId: booking.id, method: this.payMethod() })
            : of(null);
        }),
      )
      .subscribe({
        next: (payment) => {
          this.busy.set(false);
          this.paymentId = payment?.id;
          if (payment?.status === 'WAITING_FOR_BLIK') this.pending.set(payment);
          else if (payment?.redirectUrl) location.href = payment.redirectUrl;
          else this.finish();
        },
        error: (e) => {
          this.busy.set(false);
          this.toast.error(e);
        },
      });
  }

  protected finish(): void {
    void this.router.navigate(['/zamowienie/potwierdzenie'], { queryParams: { booking: this.booking?.id, payment: this.paymentId ?? this.pending()?.id } });
  }
}
