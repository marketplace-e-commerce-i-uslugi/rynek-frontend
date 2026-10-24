import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { Icon } from './icon';
import { MAIN_NAV } from './nav-items';

/** Dolny pasek mobilny: Start, Shorts, Obserwowane, Wiadomości (licznik nieprzeczytanych), Profil. */
@Component({
  selector: 'r-bottom-nav',
  imports: [RouterLink, RouterLinkActive, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .r-dot { position: absolute; top: 0; right: 6px; }
  `,
  template: `
    <nav class="r-bnav" aria-label="Nawigacja główna">
      @for (item of items; track item.link) {
        <a [routerLink]="item.link" routerLinkActive="on" [routerLinkActiveOptions]="{ exact: !!item.exact }" ariaCurrentWhenActive="page">
          <span class="wrap"><r-icon [name]="item.icon" /></span>
          {{ item.label }}
          @if (item.link === '/wiadomosci' && unread() > 0) {
            <span class="r-dot">{{ unread() }}<span class="sr-only"> nieprzeczytanych</span></span>
          }
        </a>
      }
    </nav>
  `,
})
export class BottomNav {
  readonly unread = input(0);
  protected readonly items = MAIN_NAV;
}
