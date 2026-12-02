import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthStore } from '../../core/auth/auth.store';
import { describeError } from '../../core/http/api-error';

/** Rejestracja (identity-service: POST /auth/register) → onboarding (/witaj). */
@Component({
  selector: 'r-register-page',
  imports: [FormsModule, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page narrow" style="padding-top:24px">
      <h1 class="t-h1">Załóż konto</h1>
      <p class="muted" style="margin:4px 0 20px">Jedno konto: kupujesz, sprzedajesz i oferujesz usługi.</p>
      <form (ngSubmit)="submit()" novalidate>
        <div class="r-field">
          <label class="r-label" for="name">Imię lub nazwa</label>
          <div class="r-input"><input id="name" name="name" autocomplete="name" required [(ngModel)]="displayName" /></div>
        </div>
        <div class="r-field">
          <label class="r-label" for="email">E-mail</label>
          <div class="r-input"><input id="email" name="email" type="email" autocomplete="email" required [(ngModel)]="email" /></div>
        </div>
        <div class="r-field">
          <label class="r-label" for="pw">Hasło</label>
          <div class="r-input"><input id="pw" name="pw" type="password" autocomplete="new-password" minlength="8" required [(ngModel)]="password" aria-describedby="pw-hint" /></div>
          <p class="t-cap" id="pw-hint" style="margin-top:4px">Co najmniej 8 znaków.</p>
        </div>
        <label class="r-check-row">
          <input type="checkbox" class="sr-only" name="terms" [(ngModel)]="terms" />
          <span class="r-cb" [class.on]="terms" aria-hidden="true"></span>
          <span>Akceptuję <a routerLink="/regulamin" target="_blank" class="brandc">regulamin</a> i <a routerLink="/polityka-prywatnosci" target="_blank" class="brandc">politykę prywatności</a></span>
        </label>
        @if (error()) { <p class="r-error" role="alert">{{ error() }}</p> }
        <button type="submit" class="r-btn block" style="margin-top:12px" [disabled]="busy()">{{ busy() ? 'Tworzenie konta…' : 'Załóż konto' }}</button>
      </form>
      <p style="margin-top:16px">Masz już konto? <a routerLink="/logowanie" class="brandc" style="font-weight:700">Zaloguj się</a></p>
    </div>
  `,
})
export class RegisterPage {
  private readonly auth = inject(AuthStore);
  private readonly router = inject(Router);
  protected displayName = '';
  protected email = '';
  protected password = '';
  protected terms = false;
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);

  protected submit(): void {
    if (!this.displayName || !this.email || this.password.length < 8) {
      this.error.set('Uzupełnij imię, e-mail i hasło (min. 8 znaków).');
      return;
    }
    if (!this.terms) {
      this.error.set('Zaakceptuj regulamin, aby założyć konto.');
      return;
    }
    this.busy.set(true);
    this.error.set(null);
    this.auth.register({ displayName: this.displayName, email: this.email, password: this.password }).subscribe({
      next: () => void this.router.navigateByUrl('/witaj'),
      error: (e) => {
        this.busy.set(false);
        const v = describeError(e);
        // 409 = zajęty e-mail: sama treść z serwera, bez tytułu „Nie udało się zapisać” (to nie formularz ustawień).
        this.error.set(v.status === 409 ? v.detail : `${v.title}. ${v.detail}`);
      },
    });
  }
}
