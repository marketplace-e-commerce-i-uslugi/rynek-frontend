import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { apiResource } from '../../core/api/api-resource';
import { Apis } from '../../core/api/apis';
import { cursorPager } from '../../core/api/cursor-pager';
import { SessionCounts } from '../../core/stores/session-counts';
import { ToastService } from '../../core/toast.service';
import { Avatar } from '../../ui/avatar';
import { Icon } from '../../ui/icon';
import { LoadMore } from '../../ui/load-more';
import { OfferTile } from '../../ui/offer-tile';
import { StateView } from '../../ui/state-view';

/** Obserwowane (wzór YouTube Subskrypcje): kanały (channel /users/me/following) + nowe oferty z nich (feed /feed/following). */
@Component({
  selector: 'r-following-page',
  imports: [RouterLink, Icon, Avatar, LoadMore, OfferTile, StateView],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .ch { display: grid; justify-items: center; gap: 6px; width: 88px; text-align: center; font: 600 13px/17px var(--font-sans); }
    .bell { border: 0; background: none; cursor: pointer; color: var(--ink-muted); min-height: 32px; }
    .bell[aria-pressed=true] { color: var(--brand); }
  `,
  template: `
    <div class="page">
      <h1 class="t-h1" style="padding:6px 0 10px">Obserwowane</h1>
      <r-state [res]="channels" emptyTitle="Nie obserwujesz jeszcze żadnego kanału" emptyText="Obserwuj sprzedawców, aby widzieć tu ich nowe oferty i filmy." emptyIcon="users">
        <div class="shelf" style="grid-auto-columns:88px;padding-bottom:4px" role="list" aria-label="Obserwowane kanały">
          @for (c of channels.value() ?? []; track c.id) {
            <div class="ch" role="listitem">
              <a [routerLink]="['/kanal', c.handle]" class="ch"><r-avatar [name]="c.name" [src]="c.avatarUrl" size="lg" /><span>{{ c.name }}</span></a>
              <button type="button" class="bell" [attr.aria-pressed]="c.notificationsOn" (click)="bell(c.id, !c.notificationsOn)"
                [attr.aria-label]="(c.notificationsOn ? 'Wyłącz' : 'Włącz') + ' powiadomienia: ' + c.name"><r-icon name="bell" [size]="20" /></button>
            </div>
          }
        </div>
      </r-state>
      <h2 class="t-h2 section">Nowe z obserwowanych</h2>
      <r-state [res]="feed" skeleton="grid" emptyTitle="Brak nowych ofert" emptyIcon="box">
        <div class="feed-grid" style="margin-top:12px">
          @for (item of items(); track item.offer.id) { <r-offer-tile [offer]="item.offer" /> }
        </div>
        <r-load-more [visible]="pager.hasMore()" [loading]="pager.loading()" [failed]="pager.failed()" (more)="pager.loadMore()" />
      </r-state>
    </div>
  `,
})
export class FollowingPage {
  private readonly api = inject(Apis);
  private readonly toast = inject(ToastService);
  private readonly counts = inject(SessionCounts);
  protected readonly channels = apiResource({ stream: () => this.api.channel.listFollowedChannels() });
  protected readonly feed = apiResource({ stream: () => this.api.feed.getFollowingFeed() });
  private readonly pager = cursorPager(() => this.feed.value(), (cursor) => this.api.feed.getFollowingFeed(cursor), (i) => i.offer.id);
  protected readonly items = this.pager.items;

  protected bell(channelId: string, on: boolean): void {
    this.api.channel.updateFollowNotifications(channelId, on).subscribe({
      next: () => {
        this.toast.show(on ? 'Powiadomienia włączone' : 'Powiadomienia wyłączone');
        this.channels.reload();
        this.counts.refresh();
      },
      error: (e) => this.toast.error(e),
    });
  }
}
