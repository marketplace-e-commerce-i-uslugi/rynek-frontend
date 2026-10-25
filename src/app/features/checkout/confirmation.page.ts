import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { forkJoin, of } from 'rxjs';
import { apiResource } from '../../core/api/api-resource';
import { Apis } from '../../core/api/apis';
import { DateTimePipe, MoneyPipe } from '../../core/format/format.pipes';
import { ToastService } from '../../core/toast.service';
import { Icon } from '../../ui/icon';
import { StateView } from '../../ui/state-view';

/** Potwierdzenie zamówienia lub rezerwacji: payment GET /payments/{id}, order GET /orders/{id}, booking GET /bookings/{id} + .ics. */
@Component({
  selector: 'r-confirmation-page',
  imports: [RouterLink, Icon, StateView, MoneyPipe, DateTimePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page narrow" style="padding-top:24px;text-align:center">
      <span style="display:inline-grid;place-items:center;width:64px;height:64px;border-radius:50%;background:var(--brand-tint);color:var(--brand)"><r-icon name="check" [size]="28" /></span>
      @if (bookingId()) {
        <h1 class="t-h1" style="margin-top:12px">Rezerwacja wysłana</h1>
        <r-state [res]="booking">
          @if (booking.value(); as b) {
            <p class="muted" style="margin:6px 0 16px">{{ b.offerTitle }} · {{ b.start | dateTime }}</p>
            <p><span class="r-status" [class.ok]="b.status === 'Potwierdzona'" [class.warn]="b.status === 'Oczekuje'">{{ b.status }}</span></p>
            <p class="t-cap" style="margin-top:8px">Przypomnimy Ci dzień wcześniej. Usługodawca może zaproponować inny termin.</p>
            <div class="row" style="justify-content:center;margin-top:16px;flex-wrap:wrap">
              <button type="button" class="r-btn secondary" (click)="ics(b.id)"><r-icon name="calendar" [size]="20" />Dodaj do kalendarza</button>
              <a class="r-btn" routerLink="/profil/rezerwacje">Moje rezerwacje</a>
            </div>
          }
        </r-state>
      } @else {
        <h1 class="t-h1" style="margin-top:12px">Dziękujemy za zamówienie</h1>
        <r-state [res]="data">
          @if (data.value(); as d) {
            @if (d.payment) { <p class="muted" style="margin:6px 0 16px">Płatność {{ d.payment.amount | money }} — {{ d.payment.status === 'SUCCEEDED' ? 'opłacona' : 'w trakcie' }}</p> }
            @for (o of d.orders; track o.id) {
              <div class="r-card" style="text-align:left;margin-top:8px"><div class="row"><b class="grow">{{ o.number }} · {{ o.channel.name }}</b><span class="r-status warn">{{ o.status }}</span></div><div class="t-cap">{{ o.total | money }}</div></div>
            }
            <a class="r-btn" style="margin-top:16px" routerLink="/profil/zamowienia">Moje zamówienia</a>
          }
        </r-state>
      }
      <p style="margin-top:16px"><a routerLink="/" class="brandc" style="font-weight:700">Wróć do ofert</a></p>
    </div>
  `,
})
export class ConfirmationPage {
  readonly paymentId = input<string | undefined>(undefined, { alias: 'payment' });
  readonly ordersParam = input<string | undefined>(undefined, { alias: 'orders' });
  readonly bookingId = input<string | undefined>(undefined, { alias: 'booking' });
  private readonly api = inject(Apis);
  private readonly toast = inject(ToastService);

  private readonly orderIds = computed(() => (this.ordersParam() ?? '').split(',').filter(Boolean));
  protected readonly data = apiResource({
    params: () => (this.bookingId() ? undefined : { payment: this.paymentId(), orders: this.orderIds() }),
    stream: ({ params }) =>
      forkJoin({
        payment: params.payment ? this.api.payment.getPayment(params.payment) : of(null),
        orders: params.orders.length ? forkJoin(params.orders.map((id) => this.api.order.getOrder(id))) : of([]),
      }),
  });
  protected readonly booking = apiResource({ params: () => this.bookingId(), stream: ({ params }) => this.api.booking.getBooking(params) });

  protected ics(id: string): void {
    this.api.booking.getCalendarEvent(id).subscribe({
      next: (res) => {
        const url = URL.createObjectURL(res.body ?? new Blob());
        const a = document.createElement('a');
        a.href = url;
        a.download = `rezerwacja-${id}.ics`;
        a.click();
        URL.revokeObjectURL(url);
      },
      error: (e) => this.toast.error(e),
    });
  }
}
