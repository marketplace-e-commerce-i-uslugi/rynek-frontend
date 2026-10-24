import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import type { FollowedChannel } from '../core/api/models';
import { Avatar } from './avatar';
import { Icon } from './icon';
import { MAIN_NAV, NavItem } from './nav-items';

/**
 * Boczne menu web (232 px): pięć pozycji nawigacji + lista obserwowanych kanałów (max 7, reszta pod „Pokaż więcej”).
 * Poniżej 1100 px zwija się do samych ikon (CSS w layout/shell).
 */
@Component({
  selector: 'r-side-nav',
  imports: [RouterLink, RouterLinkActive, Icon, Avatar],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { style: 'display:contents' },
  styles: `
    .more { border: 0; background: none; cursor: pointer; min-height: 44px; padding: 0 12px; font: 600 14px/20px var(--font-sans); color: var(--brand); text-align: left; }
    .label { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .r-dot { margin-left: auto; }
  `,
  template: `
    <nav class="r-side" [attr.aria-label]="heading() ?? 'Nawigacja główna'">
      @if (heading()) { <div class="r-side-h">{{ heading() }}</div> }
      @for (item of items(); track item.link + item.label) {
        <a [routerLink]="item.link" routerLinkActive="on" [routerLinkActiveOptions]="{ exact: !!item.exact }" ariaCurrentWhenActive="page" [attr.title]="item.label">
          <r-icon [name]="item.icon" /><span class="label">{{ item.label }}</span>
          @if (item.link === '/wiadomosci' && unread() > 0) { <span class="r-dot">{{ unread() }}<span class="sr-only"> nieprzeczytanych</span></span> }
        </a>
      }
      @if (channels().length) {
        <hr />
        <div class="r-side-h">Obserwowani</div>
        @for (c of visibleChannels(); track c.id) {
          <a [routerLink]="['/kanal', c.handle]" routerLinkActive="on" [attr.title]="c.name">
            <r-avatar [name]="c.name" [src]="c.avatarUrl" size="sm" /><span class="label">{{ c.name }}</span>
          </a>
        }
        @if (channels().length > 7) {
          <button type="button" class="more" (click)="expanded.set(!expanded())" [attr.aria-expanded]="expanded()">
            {{ expanded() ? 'Pokaż mniej' : 'Pokaż więcej (' + (channels().length - 7) + ')' }}
          </button>
        }
      }
    </nav>
  `,
})
export class SideNav {
  readonly items = input<NavItem[]>(MAIN_NAV);
  readonly heading = input<string | null>(null);
  readonly channels = input<FollowedChannel[]>([]);
  readonly unread = input(0);
  protected readonly expanded = signal(false);
  protected readonly visibleChannels = computed(() => (this.expanded() ? this.channels() : this.channels().slice(0, 7)));
}
