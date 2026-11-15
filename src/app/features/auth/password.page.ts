import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { IdentityApi } from '../../core/api/identity.api';
import { describeError } from '../../core/http/api-error';

/**
 * Reset hasła (identity-service): bez tokenu — POST /auth/password/forgot,
 * z tokenem z linku e-mail (?token=…) — POST /auth/password/reset.
 */
@Component({
  selector: 'r-password-page',
  imports: [FormsModule, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page narrow" style="padding-top:24px">
      @if (!token()) {
        <h1 class="t-h1">Nie pamiętasz hasła?</h1>
        <p class="muted" style="margin:4px 0 20px">Wyślemy Ci link do ustawienia nowego hasła.</p>
        @if (done()) {
          <div class="r-card" role="status"><b>Sprawdź skrzynkę</b><p class="t-cap">Jeśli konto istnieje, link jest już w drodze na {{ email }}.</p></div>
        } @else {
          <form (ngSubmit)="forgot()">
            <div class="r-field"><label class="r-label" for="email">E-mail</label><div class="r-input"><input id="email" name="email" type="email" autocomplete="email" required [(ngModel)]="email" /></div></div>
            @if (error()) { <p class="r-error" role="alert">{{ error() }}</p> }
            <button type="submit" class="r-btn block" [disabled]="busy()">Wyślij link</button>
          </form>
        }
      } @else {
        <h1 class="t-h1">Ustaw nowe hasło</h1>
        @if (done()) {
          <div class="r-card" role="status" style="margin-top:16px"><b>Hasło zmienione</b><p class="t-cap">Możesz się zalogować nowym hasłem.</p></div>
          <a routerLink="/logowanie" class="r-btn block" style="margin-top:12px">Zaloguj się</a>
        } @else {
          <form (ngSubmit)="reset()" style="margin-top:16px">
            <div class="r-field"><label class="r-label" for="pw">Nowe hasło</label><div class="r-input"><input id="pw" name="pw" type="password" autocomplete="new-password" minlength="8" maxlength="72" required [(ngModel)]="password" /></div></div>
            @if (error()) { <p class="r-error" role="alert">{{ error() }}</p> }
            <button type="submit" class="r-btn block" [disabled]="busy()">Zapisz hasło</button>
          </form>
        }
      }
      <p style="margin-top:16px"><a routerLink="/logowanie" class="brandc" style="font-weight:700">Wróć do logowania</a></p>
    </div>
  `,
})
export class PasswordPage {
  readonly token = input<string | null>(null);
  private readonly identity = inject(IdentityApi);
  protected email = '';
  protected password = '';
  protected readonly busy = signal(false);
  protected readonly done = signal(false);
  protected readonly error = signal<string | null>(null);

  protected forgot(): void {
    if (!this.email) return this.error.set('Wpisz adres e-mail.');
    this.call(this.identity.requestPasswordReset(this.email));
  }

  protected reset(): void {
    if (this.password.length < 8 || this.password.length > 72) return this.error.set('Hasło musi mieć od 8 do 72 znaków.');
    this.call(this.identity.resetPassword(this.token() ?? '', this.password));
  }

  private call(obs: ReturnType<IdentityApi['resetPassword']>): void {
    this.busy.set(true);
    this.error.set(null);
    obs.subscribe({
      next: () => {
        this.busy.set(false);
        this.done.set(true);
      },
      error: (e) => {
        this.busy.set(false);
        const v = describeError(e);
        this.error.set(`${v.title}. ${v.detail}`);
      },
    });
  }
}
