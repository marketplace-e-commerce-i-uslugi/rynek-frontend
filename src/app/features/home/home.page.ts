import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { apiResource } from '../../core/api/api-resource';
import { Apis } from '../../core/api/apis';
import { cursorPager } from '../../core/api/cursor-pager';
import type { OfferCard } from '../../core/api/models';
import { Icon } from '../../ui/icon';
import { LoadMore } from '../../ui/load-more';
import { OfferTile } from '../../ui/offer-tile';
import { ShortTile } from '../../ui/short-tile';
import { StateView } from '../../ui/state-view';

/**
 * Screen02 Start: pasek chipów (feed-service /feed/chips), feed rekomendacji (/feed/home?chip=),
 * półka Shorts co 6–8 kart (/feed/shorts). Kliknięcia i wyświetlenia idą do /feed/events i /analytics/events.
 */
@Component({
  selector: 'r-home-page',
  imports: [RouterLink, Icon, LoadMore, OfferTile, ShortTile, StateView],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .r-chips { position: sticky; top: 64px; z-index: 5; background: var(--surface); padding: 8px 0; }
    .shelf-wrap { grid-column: 1 / -1; }
  `,
  template: `
    <div class="page">
      <h1 class="sr-only">Start — polecane oferty</h1>
      <div class="r-chips" role="toolbar" aria-label="Kategorie">
        @for (c of chips.value() ?? []; track c.id) {
          <button type="button" class="r-chip" [class.on]="activeChip() === c.id" [attr.aria-pressed]="activeChip() === c.id" (click)="activeChip.set(c.id)">{{ c.label }}</button>
        }
      </div>

      <r-state [res]="feed" skeleton="grid" emptyTitle="Nic nie znaleźliśmy" emptyText="Zmień kategorię lub zobacz wszystkie oferty." emptyIcon="search">
        <div class="feed-grid" style="margin-top:8px">
          @for (item of items(); track item.offer.id; let i = $index) {
            <r-offer-tile [offer]="item.offer" (opened)="track($event)" />
            @if (i === 5 && shorts().length) {
              <section class="shelf-wrap" aria-labelledby="shorts-h">
                <div class="section-h"><r-icon name="play" [size]="20" /><h2 id="shorts-h" class="t-h2 grow" style="font-size:18px">Shorts</h2><a routerLink="/shorts" class="brandc" style="font-weight:700">Zobacz wszystkie</a></div>
                <div class="shelf">
                  @for (s of shorts(); track s.video.id) { <r-short-tile [video]="s.video" /> }
                </div>
              </section>
            }
          }
        </div>
        <r-load-more [visible]="pager.hasMore()" [loading]="pager.loading()" [failed]="pager.failed()" (more)="pager.loadMore()" />
        @if (items().length <= 5 && shorts().length) {
          <section aria-labelledby="shorts-h2">
            <div class="section-h"><r-icon name="play" [size]="20" /><h2 id="shorts-h2" class="t-h2 grow" style="font-size:18px">Shorts</h2></div>
            <div class="shelf">@for (s of shorts(); track s.video.id) { <r-short-tile [video]="s.video" /> }</div>
          </section>
        }
      </r-state>
    </div>
  `,
})
export class HomePage {
  private readonly api = inject(Apis);
  protected readonly activeChip = signal('all');

  protected readonly chips = apiResource({ stream: () => this.api.feed.getChips() });
  protected readonly feed = apiResource({ params: () => this.activeChip(), stream: ({ params }) => this.api.feed.getHomeFeed(params) });
  protected readonly shortsFeed = apiResource({ stream: () => this.api.feed.getShortsFeed() });

  private readonly pager = cursorPager(() => this.feed.value(), (cursor) => this.api.feed.getHomeFeed(this.activeChip(), cursor), (i) => i.offer.id);
  protected readonly items = this.pager.items;
  protected readonly shorts = computed(() => this.shortsFeed.value()?.items ?? []);

  protected track(offer: OfferCard): void {
    this.api.feed.recordEvents([{ type: 'TAP', offerId: offer.id }]).subscribe({ error: () => undefined });
    this.api.analytics.recordEvents([{ type: 'OFFER_VIEW', offerId: offer.id, at: new Date().toISOString() }]).subscribe({ error: () => undefined });
  }
}
