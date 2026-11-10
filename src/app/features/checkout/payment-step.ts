import { ChangeDetectionStrategy, Component, effect, ElementRef, inject, input, output, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { apiResource } from '../../core/api/api-resource';
import { Apis } from '../../core/api/apis';
import type { Payment, PaymentMethodId } from '../../core/api/models';
import { describeError } from '../../core/http/api-error';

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
      <form #blikForm class="r-card blik" style="margin-top:12px" (ngSubmit)="confirm(p)">
        <label class="r-label" for="blik">Kod BLIK z aplikacji banku</label>
        <div class="r-input"><input id="blik" name="blik" inputmode="numeric" maxlength="6" autocomplete="one-time-code" [(ngModel)]="code" (ngModelChange)="error.set(null)" [attr.aria-describedby]="error() ? 'blik-error' : null" /></div>
        @if (error()) { <p id="blik-error" class="t-cap dangerc" role="alert" style="margin:6px 0 0">{{ error() }}</p> }
        <button type="submit" class="r-btn block" style="margin-top:10px" [disabled]="code.length !== 6 || busy()">Potwierdź kod</button>
        <p class="t-cap" style="margin-top:6px">Środowisko testowe: zadziała każdy 6-cyfrowy kod poza 000000, który bank odrzuca.</p>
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
  /** Bank odrzucił kod albo płatność nie czeka już na kod; rodzic sprawdza, czy można wpisać kolejny. */
  readonly rejected = output<Payment>();

  private readonly api = inject(Apis);
  protected readonly methods = apiResource({ stream: () => this.api.payment.listPaymentMethods() });
  protected readonly method = signal<PaymentMethodId>('BLIK');
  protected readonly busy = signal(false);
  /** Powód odrzucenia kodu zostaje pod polem, dopóki nie zaczniesz wpisywać nowego (powiadomienie znika po kilku sekundach). */
  protected readonly error = signal<string | null>(null);
  protected code = '';
  private readonly blikForm = viewChild<ElementRef<HTMLFormElement>>('blikForm');

  constructor() {
    // Pole kodu pojawia się pod metodami płatności, często poniżej krawędzi ekranu: przewijamy do niego i ustawiamy kursor.
    effect(() => {
      const form = this.blikForm()?.nativeElement;
      if (!form) return;
      form.scrollIntoView({ behavior: 'smooth', block: 'center' });
      form.querySelector('input')?.focus({ preventScroll: true });
    });
  }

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
        this.code = '';
        this.error.set(describeError(e).detail);
        this.rejected.emit(p);
      },
    });
  }
}
