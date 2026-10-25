import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { apiResource } from '../../core/api/api-resource';
import { Apis } from '../../core/api/apis';
import { MoneyPipe, ShortDatePipe } from '../../core/format/format.pipes';
import { ToastService } from '../../core/toast.service';
import { StateView } from '../../ui/state-view';

/** Wypłaty: payment GET /seller/balance, /seller/payouts, PUT /seller/payout-account. */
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
        }
      </r-state>
      <h2 class="t-h3 section">Rachunek do wypłat</h2>
      <form class="r-card" style="margin-top:8px" (ngSubmit)="saveAccount()">
        <label class="r-field" style="display:block"><span class="r-label">Właściciel rachunku</span><span class="r-input"><input name="holder" [(ngModel)]="holder" autocomplete="name" /></span></label>
        <label class="r-field" style="display:block"><span class="r-label">Numer IBAN</span><span class="r-input"><input name="iban" [(ngModel)]="iban" placeholder="PL00 0000 0000 0000 0000 0000 0000" /></span></label>
        <button type="submit" class="r-btn sm" [disabled]="!holder.trim() || iban.replace(' ', '').length < 16">Zapisz rachunek</button>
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
  protected readonly balance = apiResource({ stream: () => this.api.payment.getBalance() });
  protected readonly payouts = apiResource({ stream: () => this.api.payment.listPayouts() });
  protected holder = '';
  protected iban = '';

  protected saveAccount(): void {
    this.api.payment.setPayoutAccount({ holder: this.holder.trim(), iban: this.iban.trim() }).subscribe({ next: () => this.toast.show('Rachunek zapisany'), error: (e) => this.toast.error(e) });
  }
}
