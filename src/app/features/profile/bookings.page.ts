import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { apiResource } from '../../core/api/api-resource';
import { Apis } from '../../core/api/apis';
import type { Booking } from '../../core/api/models';
import { formatMoney } from '../../core/format/format';
import { DateTimePipe, MoneyPipe } from '../../core/format/format.pipes';
import { ConfirmService } from '../../core/confirm.service';
import { ToastService } from '../../core/toast.service';
import { Icon } from '../../ui/icon';
import { PageHeader } from '../../ui/page-header';
import { Sheet } from '../../ui/sheet';
import { StateView } from '../../ui/state-view';
import { statusClass } from './status';

/** Moje rezerwacje: booking /bookings/mine, /cancel, /calendar.ics; opinia po usłudze: engagement /bookings/{id}/review. */
@Component({
  selector: 'r-bookings-page',
  imports: [FormsModule, RouterLink, Icon, PageHeader, StateView, Sheet, DateTimePipe, MoneyPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .stars button { border: 0; background: none; cursor: pointer; font-size: 28px; color: var(--line-strong); min-width: 44px; min-height: 44px; }
    .stars button.on { color: var(--star); }
  `,
  template: `
    <div class="page narrow">
      <r-page-header title="Moje rezerwacje" [large]="true" />
      <r-state [res]="bookings" emptyTitle="Brak rezerwacji" emptyText="Zarezerwuj termin na karcie usługi." emptyIcon="calendar">
        @for (b of bookings.value()?.items ?? []; track b.id) {
          <article class="r-card" style="margin-bottom:10px">
            <div class="row"><a class="grow" [routerLink]="['/oferta', b.offerId]"><b>{{ b.offerTitle }}</b></a><span [class]="'r-status ' + cls(b.status)">{{ b.status }}</span></div>
            <dl class="kv" style="margin-top:8px">
              <dt>Termin</dt><dd>{{ b.start | dateTime }}</dd>
              <dt>Wykonawca</dt><dd>{{ b.channel.name }}</dd>
              <dt>Adres</dt><dd>{{ b.address }}</dd>
              <dt>Szac. cena</dt><dd>{{ b.estimatedPrice | money }}@if (b.deposit.amount) { (zaliczka {{ b.deposit | money }}) }</dd>
            </dl>
            @if (b.status === 'Inny termin') {
              <p class="t-cap" role="status" style="margin:8px 0 0">Usługodawca proponuje {{ b.start | dateTime }}@if (b.requestedStart) { zamiast {{ b.requestedStart | dateTime }}}. Przyjmij termin albo anuluj rezerwację.</p>
            }
            @if (b.status === 'Czeka na zaliczkę') {
              <p class="t-cap" role="status" style="margin:8px 0 0">Wpłać zaliczkę@if (b.holdUntil) { do {{ b.holdUntil | dateTime }}}, inaczej termin się zwolni.</p>
            }
            @if (b.status === 'Anulowana' && b.cancelReason) { <p class="t-cap" style="margin:8px 0 0">{{ b.cancelReason }}</p> }
            <div class="row wrap-row" style="margin-top:10px;gap:8px">
              @if (b.status === 'Inny termin') { <button type="button" class="r-btn sm" (click)="acceptProposal(b)">Przyjmij termin</button> }
              @if (b.status === 'Czeka na zaliczkę') { <a class="r-btn sm accent" [routerLink]="['/rezerwacja', b.offerId]" [queryParams]="{ rezerwacja: b.id }">Zapłać zaliczkę</a> }
              @if (b.status !== 'Anulowana' && b.status !== 'Wykonana') {
                <button type="button" class="r-btn sm secondary" (click)="ics(b)"><r-icon name="calendar" [size]="16" />Do kalendarza</button>
                <button type="button" class="r-btn sm danger" (click)="cancel(b)">Anuluj</button>
              }
              @if (b.status === 'Wykonana' && !b.reviewed) { <button type="button" class="r-btn sm" (click)="reviewFor.set(b); rating.set(0)">Wystaw opinię</button> }
            </div>
          </article>
        }
      </r-state>
    </div>
    @if (reviewFor(); as b) {
      <r-sheet title="Opinia o usłudze" (closed)="reviewFor.set(null)">
        <div class="stars row" role="radiogroup" aria-label="Ocena">
          @for (n of [1, 2, 3, 4, 5]; track n) { <button type="button" role="radio" [class.on]="n <= rating()" [attr.aria-checked]="n === rating()" [attr.aria-label]="n + ' na 5'" (click)="rating.set(n)">★</button> }
        </div>
        <label class="r-label" for="rt">Komentarz</label>
        <div class="r-input area"><textarea id="rt" name="rt" [(ngModel)]="text"></textarea></div>
        <button type="button" class="r-btn block" style="margin-top:12px" (click)="review(b)">Opublikuj opinię</button>
      </r-sheet>
    }
  `,
})
export class BookingsPage {
  private readonly api = inject(Apis);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmService);
  protected readonly bookings = apiResource({ stream: () => this.api.booking.listMyBookings() });
  protected readonly reviewFor = signal<Booking | null>(null);
  protected readonly rating = signal(0);
  protected text = '';
  protected readonly cls = statusClass;

  protected acceptProposal(b: Booking): void {
    this.api.booking.acceptProposal(b.id).subscribe({ next: () => (this.toast.show('Termin przyjęty'), this.bookings.reload()), error: (e) => this.toast.error(e) });
  }

  protected async cancel(b: Booking): Promise<void> {
    const refund = b.paymentId ? `Zaliczka ${formatMoney(b.deposit)} wróci na Twoje konto.` : undefined;
    const ok = await this.confirm.ask({ title: `Anulować rezerwację „${b.offerTitle}”?`, message: refund, confirm: 'Anuluj rezerwację', cancel: 'Zostaw', danger: true });
    if (!ok) return;
    this.api.booking.cancelBooking(b.id).subscribe({ next: () => (this.toast.show(refund ? `Rezerwacja anulowana. ${refund}` : 'Rezerwacja anulowana'), this.bookings.reload()), error: (e) => this.toast.error(e) });
  }

  protected ics(b: Booking): void {
    this.api.booking.getCalendarEvent(b.id).subscribe({
      next: (res) => {
        const url = URL.createObjectURL(res.body ?? new Blob());
        const a = document.createElement('a');
        a.href = url;
        a.download = `rezerwacja-${b.id}.ics`;
        a.click();
        URL.revokeObjectURL(url);
      },
      error: (e) => this.toast.error(e),
    });
  }

  protected review(b: Booking): void {
    if (this.rating() < 1) {
      this.toast.show('Wybierz ocenę od 1 do 5 gwiazdek.', 'error');
      return;
    }
    this.api.engagement.reviewBooking(b.id, { rating: this.rating(), text: this.text }).subscribe({
      next: () => {
        this.reviewFor.set(null);
        this.toast.show('Dziękujemy za opinię');
        this.bookings.reload();
      },
      error: (e) => this.toast.error(e),
    });
  }
}
