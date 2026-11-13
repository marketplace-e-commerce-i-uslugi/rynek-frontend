import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { TopBar } from '../../layout/top-bar';
import { SessionCounts } from '../../core/stores/session-counts';
import { BottomNav } from '../../ui/bottom-nav';
import { SideNav } from '../../ui/side-nav';
import { SELLER_NAV } from '../../ui/nav-items';

/**
 * Panel sprzedawcy w osobnym menu bocznym (Screen09: Przegląd, Oferty, Zamówienia, Filmy, Statystyki, Opinie, Wiadomości…).
 * Web: menu panelu zamiast nawigacji głównej; mobile: przewijany pasek zakładek + dolny pasek aplikacji.
 */
@Component({
  selector: 'r-seller-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, TopBar, SideNav, BottomNav],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .wrap { display: flex; min-height: calc(100vh - 64px); }
    .side { display: none; }
    main { flex: 1; min-width: 0; padding-bottom: 88px; }
    .tabs { padding: 0 16px; position: sticky; top: 64px; z-index: 20; background: var(--surface); }
    .bottom { position: fixed; left: 0; right: 0; bottom: 0; z-index: 30; }
    @media (min-width: 800px) {
      .side { display: block; position: sticky; top: 64px; height: calc(100vh - 64px); }
      /* 232 px jak w głównym menu: przy 200 px plakietka licznika wiadomości przycinała napis „Wiadomości”. */
      .side ::ng-deep .r-side { width: 232px; height: 100%; }
      .tabs, .bottom { display: none; }
      main { padding-bottom: 24px; }
    }
  `,
  template: `
    <r-top-bar [showAddOffer]="false" />
    <nav class="r-tabs tabs" aria-label="Panel sprzedawcy">
      @for (i of nav; track i.link + i.label) {
        <a [routerLink]="i.link" routerLinkActive="on" [routerLinkActiveOptions]="{ exact: !!i.exact }" ariaCurrentWhenActive="page">{{ i.label }}</a>
      }
    </nav>
    <div class="wrap">
      <div class="side"><r-side-nav [items]="nav" heading="Panel sprzedawcy" [unread]="counts.unreadMessages()" /></div>
      <main id="tresc" tabindex="-1"><router-outlet /></main>
    </div>
    <div class="bottom"><r-bottom-nav [unread]="counts.unreadMessages()" /></div>
  `,
})
export class SellerLayout {
  protected readonly nav = SELLER_NAV;
  protected readonly counts = inject(SessionCounts);
}
