import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthStore } from '../../core/auth/auth.store';
import { describeError } from '../../core/http/api-error';
import { Cover } from '../../ui/cover';

/** Logowanie (identity-service: POST /auth/login, POST /auth/oauth/google, GET /users/me). */
@Component({
  selector: 'r-login-page',
  imports: [FormsModule, RouterLink, Cover],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page narrow" style="padding-top:24px">
      <r-cover class="only-web" style="margin-bottom:24px" />
      <h1 class="t-h1">Zaloguj się</h1>
      <p class="muted" style="margin:4px 0 20px">Kupuj, obserwuj kanały i pisz do sprzedawców.</p>
      <form (ngSubmit)="submit()" #f="ngForm" novalidate>
        <div class="r-field">
          <label class="r-label" for="login">E-mail lub telefon</label>
          <div class="r-input"><input id="login" name="login" autocomplete="username" required [(ngModel)]="login" /></div>
        </div>
        <div class="r-field">
          <label class="r-label" for="password">Hasło</label>
          <div class="r-input"><input id="password" name="password" type="password" autocomplete="current-password" required [(ngModel)]="password" /></div>
        </div>
        @if (error()) { <p class="r-error" role="alert">{{ error() }}</p> }
        <button type="submit" class="r-btn block" [disabled]="busy()">{{ busy() ? 'Logowanie…' : 'Zaloguj się' }}</button>
      </form>
      <button type="button" class="r-btn ghost block" style="margin-top:8px" (click)="google()" [disabled]="busy()">Zaloguj się przez Google</button>
      <div class="row" style="justify-content:space-between;margin-top:16px">
        <a routerLink="/haslo" class="brandc" style="font-weight:700">Nie pamiętasz hasła?</a>
        <a routerLink="/rejestracja" [queryParams]="{ next: next() }" class="brandc" style="font-weight:700">Załóż konto</a>
      </div>
    </div>
  `,
})
export class LoginPage {
  readonly next = input<string>('/');
  private readonly auth = inject(AuthStore);
  private readonly router = inject(Router);
  protected login = '';
  protected password = '';
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);

  protected submit(): void {
    if (!this.login || !this.password) {
      this.error.set('Wpisz e-mail lub telefon i hasło.');
      return;
    }
    this.run(this.auth.login(this.login, this.password));
  }

  /** Google Identity Services nie jest jeszcze podpięte — wysyłamy token zastępczy do identity-service. */
  protected google(): void {
    this.run(this.auth.loginWithGoogle('google-id-token'));
  }

  private run(call: ReturnType<AuthStore['login']>): void {
    this.busy.set(true);
    this.error.set(null);
    call.subscribe({
      next: (user) => {
        this.busy.set(false);
        void this.router.navigateByUrl(user.onboarded ? this.next() || '/' : '/witaj');
      },
      error: (e) => {
        this.busy.set(false);
        const v = describeError(e);
        this.error.set(v.status === 401 ? 'Nieprawidłowy login lub hasło.' : `${v.title}. ${v.detail}`);
      },
    });
  }
}
