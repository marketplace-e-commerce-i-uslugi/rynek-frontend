import { ChangeDetectionStrategy, Component, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { apiResource } from '../../core/api/api-resource';
import { Apis } from '../../core/api/apis';
import type { Payment, PaymentMethodId } from '../../core/api/models';
import { ToastService } from '../../core/toast.service';

/**
 * Wybór metody płatności (payment /payments/methods) i potwierdzenie BLIK (POST /payments/{id}/blik).
 * Rodzic tworzy płatność (POST /payments) i przekazuje ją tu, gdy czeka na kod BLIK.
 */
@Component({
  selector: 'r-payment-step',
  imports: [FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { style: 'display:block' },
  styles: `
    .opts { display: grid; gap: 8px; }
    @media (min-width: 800px) { .opts.web3 { grid-template-columns: repeat(3, 1fr); } }
    .r-opt { min-height: 52px; padding: 6px 12px; }
    .blik input { letter-spacing: .4em; font: 800 22px/28px var(--font-sans); text-align: center; }
  `,
  template: `
    <fieldset style="border:0;margin:0;padding:0">
      <legend class="t-over" style="margin:16px 0 8px">Płatność</legend>
      <div class="opts" [class.web3]="compact()">
        @for (m of methods.value() ?? []; track m.id) {
          <label class="r-opt" [class.on]="method() === m.id">
            <input type="radio" class="sr-only" name="pay" [checked]="method() === m.id" (change)="select(m.id)" />
            <span class="r-rd" [class.on]="method() === m.id" aria-hidden="true"></span>
            <span class="grow"><b>{{ m.name }}</b>@if (!compact()) { <span class="t-cap" style="color:var(--ink);display:block">{{ m.description }}</span> }</span>
          </label>
        }
      </div>
    </fieldset>
    @if (pending(); as p) {
      <form class="r-card blik" style="margin-top:12px" (ngSubmit)="confirm(p)">
        <label class="r-label" for="blik">Kod BLIK z aplikacji banku</label>
        <div class="r-input"><input id="blik" name="blik" inputmode="numeric" maxlength="6" autocomplete="one-time-code" [(ngModel)]="code" /></div>
        <button type="submit" class="r-btn block" style="margin-top:10px" [disabled]="code.length !== 6 || busy()">Potwierdź kod</button>
        <p class="t-cap" style="margin-top:6px">W trybie przykładowym zadziała dowolny 6-cyfrowy kod.</p>
      </form>
    }
  `,
})
export class PaymentStep {
  readonly compact = input(false);
  /** Płatność czekająca na kod BLIK. */
  readonly pending = input<Payment | null>(null);
  readonly methodChange = output<PaymentMethodId>();
  readonly paid = output<Payment>();

  private readonly api = inject(Apis);
  private readonly toast = inject(ToastService);
  protected readonly methods = apiResource({ stream: () => this.api.payment.listPaymentMethods() });
  protected readonly method = signal<PaymentMethodId>('BLIK');
  protected readonly busy = signal(false);
  protected code = '';

  protected select(id: PaymentMethodId): void {
    this.method.set(id);
    this.methodChange.emit(id);
  }

  protected confirm(p: Payment): void {
    this.busy.set(true);
    this.api.payment.confirmBlik(p.id, this.code).subscribe({
      next: (payment) => {
        this.busy.set(false);
        this.paid.emit(payment);
      },
      error: (e) => {
        this.busy.set(false);
        this.toast.error(e);
      },
    });
  }
}
