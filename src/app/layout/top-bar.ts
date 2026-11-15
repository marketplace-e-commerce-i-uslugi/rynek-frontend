import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { filter } from 'rxjs';
import { AuthStore } from '../core/auth/auth.store';
import { CartStore } from '../core/stores/cart.store';
import { SessionCounts } from '../core/stores/session-counts';
import { ThemeService } from '../core/theme.service';
import { Avatar } from '../ui/avatar';
import { Icon } from '../ui/icon';
import { SampleDataBadge } from '../ui/sample-data-badge';

/**
 * Nagłówek aplikacji. Web: logo, wyszukiwarka, „Dodaj ofertę” (accent), koszyk, dzwonek, awatar.
 * Mobile: logo, wyszukiwanie, koszyk, dzwonek (wyszukiwarka i „Dodaj ofertę” są w Profilu / na /szukaj).
 */
@Component({
  selector: 'r-top-bar',
  imports: [FormsModule, RouterLink, Icon, Avatar, SampleDataBadge],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    header { position: sticky; top: 0; z-index: 40; display: flex; align-items: center; gap: 12px; padding: 8px 16px; background: var(--surface); border-bottom: 1px solid var(--line); min-height: 64px; }
    .r-search { max-width: 640px; margin: 0 auto; }
    .ib { position: relative; display: inline-grid; place-items: center; width: 44px; height: 44px; border-radius: 50%; color: var(--ink); background: none; border: 0; cursor: pointer; }
    .ib:hover { background: var(--surface-muted); }
    .ib .r-dot { position: absolute; top: 2px; right: 0; }
    .skip { position: absolute; left: -9999px; }
    .skip:focus { left: 16px; top: 8px; z-index: 100; background: var(--surface-raised); padding: 8px 12px; border-radius: var(--radius-md); }
    .actions { display: flex; align-items: center; gap: 4px; margin-left: auto; }
    @media (min-width: 800px) { .actions { margin-left: 0; } }
  `,
  template: `
    <a class="skip" href="#tresc">Przejdź do treści</a>
    <header>
      <a routerLink="/" class="r-logo" aria-label="Rynek — strona główna">rynek<span>.</span></a>
      @if (!minimal()) {
        <form class="r-search grow only-web" role="search" (ngSubmit)="search()">
          <r-icon name="search" [size]="20" />
          <label class="sr-only" for="top-q">Szukaj produktów i usług</label>
          <input id="top-q" name="q" type="search" placeholder="Szukaj produktów i usług" [ngModel]="q()" (ngModelChange)="q.set($event)" autocomplete="off" />
        </form>
      } @else {
        <span class="grow"></span>
      }
      <div class="actions">
        <r-sample-data-badge />
        @if (!minimal()) {
          <a class="ib only-mobile" routerLink="/szukaj" aria-label="Szukaj"><r-icon name="search" [size]="20" /></a>
          @if (auth.isSeller() && showAddOffer()) {
            <a class="r-btn sm accent only-web" routerLink="/sprzedawca/oferta/nowa"><r-icon name="plus" [size]="20" />Dodaj ofertę</a>
          }
          <a class="ib" routerLink="/koszyk" [attr.aria-label]="'Koszyk' + (cart.count() ? ', ' + cart.count() + ' szt.' : '')">
            <r-icon name="cart" />
            @if (cart.count()) { <span class="r-dot" aria-hidden="true">{{ cart.count() }}</span> }
          </a>
          <a class="ib" routerLink="/powiadomienia" [attr.aria-label]="'Powiadomienia' + (counts.unreadNotifications() ? ', ' + counts.unreadNotifications() + ' nowych' : '')">
            <r-icon name="bell" />
            @if (counts.unreadNotifications()) { <span class="r-dot" aria-hidden="true">{{ counts.unreadNotifications() }}</span> }
          </a>
        }
        <button type="button" class="ib only-web" (click)="theme.toggle()" [attr.aria-label]="theme.theme() === 'dark' ? 'Włącz motyw jasny' : 'Włącz motyw ciemny'"><r-icon name="moon" [size]="20" /></button>
        @if (auth.user(); as user) {
          <a class="ib only-web" routerLink="/profil" [attr.aria-label]="'Profil: ' + user.displayName"><r-avatar [name]="user.displayName" [src]="user.avatarUrl" size="sm" /></a>
        } @else if (!auth.isLoggedIn()) {
          <a class="r-btn sm ghost" routerLink="/logowanie" [queryParams]="{ next: returnTo() }">Zaloguj się</a>
        }
      </div>
    </header>
  `,
})
export class TopBar {
  /** Wersja bez wyszukiwarki i ikon — checkout i ekrany logowania. */
  readonly minimal = input(false);
  /** Panel sprzedawcy ma własny przycisk accent „Dodaj ofertę” — w nagłówku byłby drugi na ekranie. */
  readonly showAddOffer = input(true);
  protected readonly auth = inject(AuthStore);
  protected readonly cart = inject(CartStore);
  protected readonly counts = inject(SessionCounts);
  protected readonly theme = inject(ThemeService);
  protected readonly router = inject(Router);

  /** Adresy ekranów logowania i odzyskiwania konta nie wracają jako next: /haslo?token=… zdradzałby token w adresie logowania. */
  protected returnTo(): string | null {
    return ['/logowanie', '/rejestracja', '/haslo'].some((p) => this.router.url.startsWith(p)) ? null : this.router.url;
  }
  protected readonly q = signal('');

  constructor() {
    // Pole w nagłówku pokazuje bieżące zapytanie z adresu (po wyborze podpowiedzi albo filtrów).
    this.router.events.pipe(filter((e) => e instanceof NavigationEnd), takeUntilDestroyed()).subscribe(() => {
      this.q.set(this.router.url.startsWith('/szukaj') ? String(this.router.parseUrl(this.router.url).queryParams['q'] ?? '') : '');
    });
  }

  protected search(): void {
    const q = this.q().trim();
    if (q) void this.router.navigate(['/szukaj'], { queryParams: { q } });
  }
}
