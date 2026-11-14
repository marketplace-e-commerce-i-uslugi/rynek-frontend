import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { apiResource } from '../../core/api/api-resource';
import { Apis } from '../../core/api/apis';
import { cursorPager } from '../../core/api/cursor-pager';
import { AuthStore } from '../../core/auth/auth.store';
import { CompactPipe, PluralPipe, ShortDatePipe } from '../../core/format/format.pipes';
import { SessionCounts } from '../../core/stores/session-counts';
import { ToastService } from '../../core/toast.service';
import { Avatar } from '../../ui/avatar';
import { ChannelHeader } from '../../ui/channel-header';
import { Icon } from '../../ui/icon';
import { LoadMore } from '../../ui/load-more';
import { OfferTile } from '../../ui/offer-tile';
import { ShortTile } from '../../ui/short-tile';
import { StateView } from '../../ui/state-view';
import { Thumb } from '../../ui/thumb';

type Tab = 'oferty' | 'filmy' | 'opinie' | 'o-nas';

/**
 * Screen05 Kanał sprzedawcy (wzór kanału YouTube). channel: by-handle, about, follow/unfollow, dzwonek;
 * zakładki: Oferty → catalog /offers?channelId=&sort=, Filmy → tiktok /channels/{id}/videos,
 * Opinie → engagement /channels/{id}/reviews + rating-summary, O nas → channel /about. „Napisz” → chat.
 */
@Component({
  selector: 'r-channel-page',
  imports: [RouterLink, ChannelHeader, OfferTile, ShortTile, Thumb, Avatar, Icon, LoadMore, StateView, CompactPipe, PluralPipe, ShortDatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .featured { display: grid; gap: 16px; margin: 16px 0; }
    @media (min-width: 800px) { .featured { grid-template-columns: 300px 1fr; align-items: start; } }
    .grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px 10px; }
    @media (min-width: 900px) { .grid { grid-template-columns: repeat(4, minmax(0, 1fr)); } }
    .bar { display: grid; grid-template-columns: 28px 1fr 56px; gap: 8px; align-items: center; font: 600 13px/18px var(--font-sans); }
    .bar i { display: block; height: 8px; border-radius: 4px; background: var(--brand); }
  `,
  template: `
    <div class="page">
      <r-state [res]="channel" notFoundTitle="Nie znaleźliśmy tego kanału">
        @if (channel.value(); as c) {
          <r-channel-header [channel]="c" [own]="own()" (followToggle)="toggleFollow()" (bellToggle)="toggleBell()" (message)="message()" />

          <div class="r-tabs" role="tablist" aria-label="Zakładki kanału">
            @for (t of tabs; track t.id) {
              <button type="button" role="tab" [class.on]="tab() === t.id" [attr.aria-selected]="tab() === t.id" (click)="tab.set(t.id)">{{ t.label }}</button>
            }
          </div>

          <div role="tabpanel" style="padding-top:12px">
            @switch (tab()) {
              @case ('oferty') {
                @if (featured(); as v) {
                  <div class="featured">
                    <r-thumb [tone]="v.tone" [placeholder]="'Polecany film: ' + v.title" [video]="true" [durationSec]="v.durationSec" />
                    <div>
                      <div class="t-over">Polecany film</div>
                      <h2 class="t-h2" style="margin:4px 0">{{ v.title }}</h2>
                      <div class="t-cap">{{ v.viewCount | compact }} wyświetleń</div>
                      @if (v.offerId) { <a class="r-btn sm" style="margin-top:10px" [routerLink]="['/oferta', v.offerId]">Zobacz powiązaną ofertę</a> }
                    </div>
                  </div>
                }
                <div class="r-chips" style="margin:10px 0" role="radiogroup" aria-label="Sortowanie">
                  @for (s of sorts; track s.id) {
                    <button type="button" class="r-chip" role="radio" [class.on]="sort() === s.id" [attr.aria-checked]="sort() === s.id" (click)="sort.set(s.id)">{{ s.label }}</button>
                  }
                </div>
                <r-state [res]="offers" skeleton="grid" emptyTitle="Ten kanał nie ma jeszcze ofert" emptyIcon="box">
                  <div class="grid">@for (o of offerPager.items(); track o.id) { <r-offer-tile [offer]="o" variant="compact" /> }</div>
                  <r-load-more [visible]="offerPager.hasMore()" [loading]="offerPager.loading()" [failed]="offerPager.failed()" (more)="offerPager.loadMore()" />
                </r-state>
              }
              @case ('filmy') {
                <r-state [res]="videos" skeleton="grid" emptyTitle="Brak filmów" emptyIcon="video">
                  @if (shorts().length) {
                    <h2 class="t-h3" style="margin-bottom:8px">Shorts</h2>
                    <div class="shelf">@for (v of shorts(); track v.id) { <r-short-tile [video]="v" /> }</div>
                  }
                  <h2 class="t-h3 section" style="margin-bottom:8px">Filmy</h2>
                  <div class="grid">
                    @for (v of longVideos(); track v.id) {
                      <a [routerLink]="v.offerId ? ['/oferta', v.offerId] : null" class="col" style="gap:6px">
                        <r-thumb [tone]="v.tone" [placeholder]="v.title" [video]="true" [durationSec]="v.durationSec" />
                        <b class="r-title" style="font-size:14px">{{ v.title }}</b>
                        <span class="r-meta">{{ v.viewCount | compact }} wyświetleń</span>
                      </a>
                    }
                  </div>
                </r-state>
              }
              @case ('opinie') {
                @if (rating.value(); as rs) {
                  <div class="row" style="gap:20px;align-items:flex-start;margin-bottom:12px">
                    <div><div class="t-display">{{ rs.average.toFixed(1).replace('.', ',') }}</div><div class="t-cap">{{ rs.count | compact }} {{ rs.count | plural: 'opinia' : 'opinie' : 'opinii' }}</div></div>
                    <div class="grow col" style="gap:4px" aria-label="Rozkład ocen">
                      @for (s of stars; track s) {
                        <div class="bar"><span>{{ s }}★</span><i [style.width.%]="rs.count ? (rs.distribution[s] / rs.count) * 100 : 0"></i><span class="muted">{{ rs.distribution[s] | compact }}</span></div>
                      }
                    </div>
                  </div>
                }
                <r-state [res]="reviews" emptyTitle="Brak opinii" emptyIcon="star">
                  @for (r of reviews.value()?.items ?? []; track r.id) {
                    <article class="list-row" style="align-items:flex-start;flex-direction:column;gap:4px">
                      <div class="row"><r-avatar [name]="r.author.name" size="sm" /><b>{{ r.author.name }}</b><span class="r-meta">· {{ r.rating }}/5 · {{ r.createdAt | shortDate }}</span></div>
                      @if (r.verifiedPurchase) { <span class="r-status ok">Opinia zweryfikowanego zakupu @if (r.offerTitle) { · {{ r.offerTitle }} }</span> }
                      <p>{{ r.text }}</p>
                      @if (r.reply) { <p class="r-meta" style="margin-left:40px"><b style="color:var(--ink)">Odpowiedź sprzedawcy:</b> {{ r.reply.text }}</p> }
                    </article>
                  }
                </r-state>
              }
              @case ('o-nas') {
                <r-state [res]="about">
                  @if (about.value(); as a) {
                    <p style="margin-bottom:12px">{{ a.description }}</p>
                    <dl class="kv" style="grid-template-columns:160px 1fr">
                      @if (a.address) { <dt>Adres</dt><dd>{{ a.address }}</dd> }
                      @if (a.openingHours) { <dt>Godziny</dt><dd>{{ a.openingHours }}</dd> }
                      @if (a.phone) { <dt>Telefon</dt><dd><a [href]="'tel:' + a.phone.replaceAll(' ', '')">{{ a.phone }}</a></dd> }
                      @if (a.email) { <dt>E-mail</dt><dd><a [href]="'mailto:' + a.email">{{ a.email }}</a></dd> }
                      @if (a.company; as co) {
                        <dt>Firma</dt><dd>{{ co.companyName }}, NIP {{ co.nip }}</dd>
                        <dt>Adres rejestrowy</dt><dd>{{ co.registeredAddress }}</dd>
                      }
                      <dt>Na Rynku od</dt><dd>{{ a.joinedAt | shortDate }}</dd>
                    </dl>
                    @if (!own()) {
                      <div class="row" style="margin-top:16px">
                        <button type="button" class="r-btn" (click)="message()"><r-icon name="chat" [size]="20" />Napisz</button>
                        @if (a.phone) { <a class="r-btn ghost" [href]="'tel:' + a.phone.replaceAll(' ', '')"><r-icon name="phone" [size]="20" />Zadzwoń</a> }
                      </div>
                    }
                  }
                </r-state>
              }
            }
          </div>
        }
      </r-state>
    </div>
  `,
})
export class ChannelPage {
  readonly handle = input.required<string>();
  private readonly api = inject(Apis);
  private readonly auth = inject(AuthStore);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  private readonly counts = inject(SessionCounts);

  protected readonly tabs: { id: Tab; label: string }[] = [{ id: 'oferty', label: 'Oferty' }, { id: 'filmy', label: 'Filmy' }, { id: 'opinie', label: 'Opinie' }, { id: 'o-nas', label: 'O nas' }];
  protected readonly sorts = [{ id: 'newest' as const, label: 'Najnowsze' }, { id: 'popular' as const, label: 'Popularne' }, { id: 'cheapest' as const, label: 'Najtańsze' }];
  protected readonly stars = ['5', '4', '3', '2', '1'] as const;
  protected readonly tab = signal<Tab>('oferty');
  protected readonly sort = signal<'newest' | 'popular' | 'cheapest'>('newest');

  protected readonly channel = apiResource({ params: () => this.handle(), stream: ({ params }) => this.api.channel.getChannelByHandle(params) });
  private readonly id = computed(() => this.channel.value()?.id);
  protected readonly own = computed(() => !!this.id() && this.id() === this.auth.user()?.channelId);
  protected readonly offers = apiResource({ params: () => (this.id() ? { id: this.id()!, sort: this.sort() } : undefined), stream: ({ params }) => this.api.catalog.listOffers(params.id, params.sort) });
  protected readonly offerPager = cursorPager(() => this.offers.value(), (cursor) => this.api.catalog.listOffers(this.id()!, this.sort(), cursor), (o) => o.id);
  protected readonly videos = apiResource({ params: () => this.id(), stream: ({ params }) => this.api.tiktok.getVideos(params) });
  protected readonly reviews = apiResource({ params: () => (this.tab() === 'opinie' ? this.id() : undefined), stream: ({ params }) => this.api.engagement.listReviews(params) });
  protected readonly rating = apiResource({ params: () => (this.tab() === 'opinie' ? this.id() : undefined), stream: ({ params }) => this.api.engagement.getRatingSummary(params) });
  protected readonly about = apiResource({ params: () => this.id(), stream: ({ params }) => this.api.channel.getAbout(params) });

  protected readonly shorts = computed(() => (this.videos.value()?.items ?? []).filter((v) => v.vertical));
  protected readonly longVideos = computed(() => (this.videos.value()?.items ?? []).filter((v) => !v.vertical));
  protected readonly featured = computed(() => this.longVideos()[0] ?? null);

  private requireLogin(): boolean {
    if (this.auth.isLoggedIn()) return true;
    void this.router.navigate(['/logowanie'], { queryParams: { next: this.router.url } });
    return false;
  }

  protected toggleFollow(): void {
    const c = this.channel.value();
    if (!c || !this.requireLogin()) return;
    (c.following ? this.api.channel.unfollow(c.id) : this.api.channel.follow(c.id)).subscribe({
      next: () => {
        this.toast.show(c.following ? `Nie obserwujesz już kanału ${c.name}` : `Obserwujesz ${c.name}`);
        // Stan od razu z odpowiedzi 204, bez czekania na ponowne pobranie kanału.
        this.channel.value.set({ ...c, following: !c.following, notificationsOn: c.following ? false : c.notificationsOn, followersCount: Math.max(0, c.followersCount + (c.following ? -1 : 1)) });
        this.counts.refresh();
      },
      error: (e) => this.toast.error(e),
    });
  }

  protected toggleBell(): void {
    const c = this.channel.value();
    if (!c) return;
    this.api.channel.updateFollowNotifications(c.id, !c.notificationsOn).subscribe({
      next: () => {
        this.toast.show(c.notificationsOn ? 'Powiadomienia wyłączone' : 'Powiadomimy Cię o nowych ofertach i filmach');
        this.channel.value.set({ ...c, notificationsOn: !c.notificationsOn });
      },
      error: (e) => this.toast.error(e),
    });
  }

  /** Rozmowa wymaga kontekstu oferty — używamy pierwszej oferty kanału. */
  protected message(): void {
    if (!this.requireLogin()) return;
    const first = this.offers.value()?.items[0];
    if (!first) {
      this.toast.show('Ten kanał nie ma jeszcze ofert, do których można napisać.', 'info');
      return;
    }
    this.api.chat.createChat(first.id).subscribe({ next: (chat) => void this.router.navigate(['/wiadomosci', chat.id]), error: (e) => this.toast.error(e) });
  }
}
