import { ChangeDetectionStrategy, ChangeDetectorRef, Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { apiResource } from '../../core/api/api-resource';
import { Apis } from '../../core/api/apis';
import { MoneyPipe, ShortDatePipe } from '../../core/format/format.pipes';
import { ToastService } from '../../core/toast.service';
import { StateView } from '../../ui/state-view';

/** Wypłaty: payment GET /seller/balance, /seller/payouts, GET i PUT /seller/payout-account. */
@Component({
  selector: 'r-seller-payouts-page',
  imports: [FormsModule, StateView, MoneyPipe, ShortDatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page narrow">
      <h1 class="t-h1" style="margin-bottom:12px">Wypłaty</h1>
      <r-state [res]="balance">
        @if (balance.value(); as b) {
          <div class="g2">
            <div class="r-stat"><div class="l">Dostępne</div><div class="v" style="font-size:22px">{{ b.available | money }}</div></div>
            <div class="r-stat"><div class="l">Oczekujące</div><div class="v" style="font-size:22px">{{ b.pending | money }}</div></div>
          </div>
          @if (b.commissionPercent) { <p class="t-cap" style="margin-top:8px">Kwoty są po odjęciu prowizji platformy: {{ b.commissionPercent }}% wartości towarów (bez dostawy).</p> }
        }
      </r-state>
      <h2 class="t-h3 section">Przychody</h2>
      <r-state [res]="earnings" emptyTitle="Brak przychodów" emptyIcon="card">
        @for (e of earnings.value()?.items ?? []; track e.referenceId) {
          <div class="list-row">
            <span class="grow">{{ e.label ?? (e.type === 'BOOKING' ? 'Zaliczka' : 'Zamówienie') }} · {{ e.createdAt | shortDate }}<span class="t-cap" style="display:block">Od kupującego {{ e.gross | money }} · prowizja {{ e.commission | money }}</span></span>
            <b>{{ e.net | money }}</b>
            <span class="r-status" [class.ok]="e.released && !e.refunded" [class.warn]="!e.released && !e.refunded">{{ e.refunded ? 'Zwrócono' : e.released ? 'Dostępne' : 'Oczekuje' }}</span>
          </div>
        }
      </r-state>
      <h2 class="t-h3 section">Rachunek do wypłat</h2>
      <form class="r-card" style="margin-top:8px" (ngSubmit)="saveAccount()">
        <label class="r-field" style="display:block"><span class="r-label">Właściciel rachunku</span><span class="r-input"><input name="holder" [(ngModel)]="holder" autocomplete="name" /></span></label>
        <label class="r-field" style="display:block"><span class="r-label">Numer IBAN</span><span class="r-input"><input name="iban" [(ngModel)]="iban" placeholder="PL i 26 cyfr" /></span></label>
        <button type="submit" class="r-btn sm" [disabled]="!holder.trim() || iban.replace(spaces, '').length < 16">Zapisz rachunek</button>
      </form>
      <h2 class="t-h3 section">Historia</h2>
      <r-state [res]="payouts" emptyTitle="Brak wypłat" emptyIcon="card">
        @for (p of payouts.value()?.items ?? []; track p.id) {
          <div class="list-row"><span class="grow">{{ p.createdAt | shortDate }}</span><b>{{ p.amount | money }}</b><span class="r-status" [class.ok]="p.status === 'Wypłacono'" [class.warn]="p.status !== 'Wypłacono'">{{ p.status }}</span></div>
        }
      </r-state>
    </div>
  `,
})
export class SellerPayoutsPage {
  private readonly api = inject(Apis);
  private readonly toast = inject(ToastService);
  private readonly cdr = inject(ChangeDetectorRef);
  protected readonly balance = apiResource({ stream: () => this.api.payment.getBalance() });
  protected readonly payouts = apiResource({ stream: () => this.api.payment.listPayouts() });
  protected readonly earnings = apiResource({ stream: () => this.api.payment.listEarnings() });
  protected holder = '';
  protected iban = '';
  protected readonly spaces = /\s/g;

  constructor() {
    // 404 oznacza brak zapisanego rachunku: formularz zostaje pusty.
    this.api.payment.getPayoutAccount().subscribe({
      next: (a) => {
        this.holder = a.holder;
        this.iban = a.iban;
        this.cdr.markForCheck();
      },
      error: () => undefined,
    });
  }

  /** Backend sprawdza sumę kontrolną IBAN i zwraca numer w grupach po 4 znaki. OnPush: pola zmienione w callbacku trzeba oznaczyć do odświeżenia. */
  protected saveAccount(): void {
    this.api.payment.setPayoutAccount({ holder: this.holder.trim(), iban: this.iban.trim() }).subscribe({
      next: (a) => {
        this.holder = a.holder;
        this.iban = a.iban;
        this.cdr.markForCheck();
        this.toast.show('Rachunek zapisany. Wypłaty idą na niego codziennie rano.');
      },
      error: (e) => this.toast.error(e),
    });
  }
}
