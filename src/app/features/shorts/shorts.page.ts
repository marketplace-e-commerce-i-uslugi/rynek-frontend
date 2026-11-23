import { ChangeDetectionStrategy, Component, computed, effect, ElementRef, inject, input, signal, viewChildren } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { catchError, forkJoin, map, of } from 'rxjs';
import { apiResource } from '../../core/api/api-resource';
import { EventTracker } from '../../core/analytics/event-tracker';
import { Apis } from '../../core/api/apis';
import type { ShortItem } from '../../core/api/models';
import { AuthStore } from '../../core/auth/auth.store';
import { EmbedUrlPipe } from '../../core/format/embed-url.pipe';
import { CompactPipe } from '../../core/format/format.pipes';
import { CartStore } from '../../core/stores/cart.store';
import { ToastService } from '../../core/toast.service';
import { Avatar } from '../../ui/avatar';
import { Icon } from '../../ui/icon';
import { offerPrice } from '../../ui/offer-tile';
import { StateView } from '../../ui/state-view';

/**
 * Shorts: pionowy odtwarzacz z szyną akcji (polub, pytanie, udostępnij), kanał z „Obserwuj” i jedyny przycisk accent
 * „Kup teraz” z ceną. Zakładki: Dla Ciebie (feed /feed/shorts) i Najnowsze (tiktok /videos/shorts).
 * Wideo osadza tiktok-integration (embedUrl); bez embeda pokazujemy okładkę w kolorze media-*.
 */
@Component({
  selector: 'r-shorts-page',
  imports: [RouterLink, Icon, Avatar, CompactPipe, EmbedUrlPipe, StateView],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .strip { height: calc(100vh - 64px - 88px); overflow-y: auto; scroll-snap-type: y mandatory; scrollbar-width: none; }
    @media (min-width: 800px) { .strip { height: calc(100vh - 64px - 60px); } }
    .item { height: 100%; scroll-snap-align: start; display: flex; justify-content: center; align-items: center; padding: 8px 0; gap: 12px; }
    .player { position: relative; height: 100%; aspect-ratio: 9/16; max-width: 100%; border-radius: var(--radius-lg); overflow: hidden; display: flex; flex-direction: column; justify-content: flex-end; }
    .player iframe { position: absolute; inset: 0; width: 100%; height: 100%; border: 0; }
    .info { position: relative; padding: 12px; background: linear-gradient(transparent, var(--scrim)); color: #fff; display: grid; gap: 8px; }
    .rail { display: flex; flex-direction: column; gap: 14px; align-self: flex-end; padding-bottom: 12px; }
    .rail button, .rail a { display: grid; justify-items: center; gap: 2px; border: 0; background: none; cursor: pointer; color: var(--ink); font: 600 12px/14px var(--font-sans); }
    .rail .ic-wrap { width: 48px; height: 48px; border-radius: 50%; background: var(--surface-muted); display: grid; place-items: center; }
    .rail button[aria-pressed=true] .ic-wrap { background: var(--brand-tint); color: var(--brand); }
    .ph { position: absolute; top: 12px; left: 12px; font: 600 12px/16px var(--font-sans); color: var(--ink-muted); }
    .tabs { display: flex; justify-content: center; }
  `,
  template: `
    <h1 class="sr-only">Shorts</h1>
    <div class="tabs r-tabs" role="tablist">
      <button type="button" role="tab" [class.on]="tab() === 'for-you'" [attr.aria-selected]="tab() === 'for-you'" (click)="tab.set('for-you')">Dla Ciebie</button>
      <button type="button" role="tab" [class.on]="tab() === 'latest'" [attr.aria-selected]="tab() === 'latest'" (click)="tab.set('latest')">Najnowsze</button>
    </div>
    <r-state [res]="shorts" emptyTitle="Brak filmów" emptyIcon="video">
      <div class="strip">
        @for (s of ordered(); track s.video.id) {
          <section class="item" #item [attr.aria-label]="s.video.title" [attr.data-id]="s.video.id" [attr.data-offer]="s.offer?.id">
            <div [class]="'player m' + s.video.tone">
              @if (s.video.embedUrl | embedUrl; as safe) {
                <iframe [src]="safe" [title]="s.video.title" allow="encrypted-media; picture-in-picture" loading="lazy"></iframe>
              } @else {
                <span class="ph" aria-hidden="true">{{ s.video.title }}</span>
              }
              <div class="info">
                <div class="row">
                  @if (s.video.channel; as ch) {
                    <a [routerLink]="['/kanal', ch.handle]" class="row" style="color:#fff"><r-avatar [name]="ch.name" size="sm" /><b>{{ ch.name }}</b></a>
                    <button type="button" class="r-btn sm secondary" style="color:#fff;border-color:#fff;min-height:36px" (click)="follow(ch.id)">
                      {{ followed().has(ch.id) ? 'Obserwujesz' : 'Obserwuj' }}
                    </button>
                  }
                </div>
                <div style="font-weight:700">{{ s.video.title }}</div>
                <div class="t-cap" style="color:#fff;opacity:.9">{{ s.video.viewCount | compact }} wyświetleń @if (s.video.captions) { · Napisy }</div>
                @if (s.offer; as o) {
                  <button type="button" class="r-btn accent block" (click)="buy(o.id)">Kup teraz · {{ price(s) }}</button>
                }
              </div>
            </div>
            <div class="rail">
              @if (s.offer; as o) {
                <button type="button" [attr.aria-pressed]="liked().has(o.id)" (click)="like(o.id)"><span class="ic-wrap"><r-icon name="like" /></span>{{ liked().has(o.id) ? 'Lubisz' : 'Polub' }}</button>
                <a [routerLink]="['/oferta', o.id]" fragment="pytania" class="rail-a"><span class="ic-wrap"><r-icon name="comment" /></span>Pytanie</a>
              }
              <button type="button" (click)="share(s)"><span class="ic-wrap"><r-icon name="share" /></span>Udostępnij</button>
            </div>
          </section>
        }
      </div>
    </r-state>
  `,
})
export class ShortsPage {
  /** ?v=<videoId> — od którego filmu zacząć (kafel z półki na Start). */
  readonly v = input<string | null>(null);
  private readonly api = inject(Apis);
  private readonly tracker = inject(EventTracker);
  private readonly auth = inject(AuthStore);
  private readonly cart = inject(CartStore);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);

  protected readonly tab = signal<'for-you' | 'latest'>('for-you');
  protected readonly liked = signal(new Set<string>());
  protected readonly followed = signal(new Set<string>());
  private readonly items = viewChildren<ElementRef<HTMLElement>>('item');

  protected readonly shorts = apiResource({
    params: () => this.tab(),
    stream: ({ params }) =>
      params === 'for-you'
        ? this.api.feed.getShortsFeed()
        : this.api.tiktok.listShorts().pipe(map((p) => ({ items: p.items.map((video) => ({ video, offer: null }) as ShortItem), nextCursor: p.nextCursor }))),
  });

  protected readonly ordered = computed(() => this.shorts.value()?.items ?? []);

  constructor() {
    // Polubienia: feed niesie same karty ofert, a `liked` jest w szczegółach oferty, więc po wczytaniu filmów dopytujemy o nie raz.
    effect(() => {
      if (!this.auth.isLoggedIn()) return;
      const ids = [...new Set(this.ordered().map((s) => s.offer?.id).filter((id): id is string => !!id))];
      if (!ids.length) return;
      forkJoin(ids.map((id) => this.api.catalog.getOffer(id).pipe(map((o) => (o.liked ? id : null)), catchError(() => of(null))))).subscribe((likedIds) => {
        const found = likedIds.filter((id): id is string => !!id);
        if (found.length) this.liked.update((s) => new Set([...s, ...found]));
      });
    });
    // Kanały, które już obserwujesz: przycisk od początku pokazuje „Obserwujesz”.
    if (this.auth.isLoggedIn()) {
      this.api.channel.listFollowedChannels().subscribe({ next: (list) => this.followed.set(new Set(list.map((c) => c.id))), error: () => undefined });
    }
    effect((onCleanup) => {
      // Film pokazany w Shorts: sekcja widoczna w ok. 60% (raz na ofertę w sesji; film bez oferty nie ma czyich statystyk liczyć).
      const els = this.items().map((e) => e.nativeElement);
      if (typeof IntersectionObserver === 'undefined' || !els.length) return;
      const observer = new IntersectionObserver((entries) => {
        for (const entry of entries) {
          const offerId = (entry.target as HTMLElement).dataset['offer'];
          if (entry.isIntersecting && offerId) this.tracker.track('VIDEO_PLAY', offerId, { once: true });
        }
      }, { threshold: 0.6 });
      els.forEach((el) => observer.observe(el));
      onCleanup(() => observer.disconnect());
    });
    effect(() => {
      const id = this.v();
      const el = this.items().find((e) => e.nativeElement.dataset['id'] === id);
      el?.nativeElement.scrollIntoView({ block: 'start' });
    });
  }

  protected price(s: ShortItem): string {
    return s.offer ? offerPrice(s.offer) : '';
  }

  protected buy(offerId: string): void {
    this.api.analytics.recordEvents([{ type: 'BUY_NOW_CLICK', offerId, at: new Date().toISOString() }]).subscribe({ error: () => undefined });
    this.cart.addThen(offerId, 1, false)?.subscribe({ next: () => void this.router.navigateByUrl('/koszyk'), error: (e) => this.toast.error(e) });
  }

  protected like(offerId: string): void {
    if (!this.requireLogin()) return;
    const on = this.liked().has(offerId);
    (on ? this.api.engagement.unlikeOffer(offerId) : this.api.engagement.likeOffer(offerId)).subscribe({
      next: () => this.liked.update((s) => toggled(s, offerId)),
      error: (e) => this.toast.error(e),
    });
  }

  protected follow(channelId: string): void {
    if (!this.requireLogin()) return;
    const on = this.followed().has(channelId);
    (on ? this.api.channel.unfollow(channelId) : this.api.channel.follow(channelId)).subscribe({
      next: () => this.followed.update((s) => toggled(s, channelId)),
      error: (e) => this.toast.error(e),
    });
  }

  protected share(s: ShortItem): void {
    const url = `${location.origin}/shorts?v=${s.video.id}`;
    navigator.clipboard?.writeText(url).then(() => this.toast.show('Link skopiowany'), () => this.toast.show(url, 'info'));
  }

  private requireLogin(): boolean {
    if (this.auth.isLoggedIn()) return true;
    void this.router.navigate(['/logowanie'], { queryParams: { next: this.router.url } });
    return false;
  }
}

function toggled(set: Set<string>, id: string): Set<string> {
  const next = new Set(set);
  if (next.has(id)) next.delete(id);
  else next.add(id);
  return next;
}
