import { ChangeDetectionStrategy, Component, computed, effect, ElementRef, inject, input, signal, untracked, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { catchError, map, of, throwError } from 'rxjs';
import { Router, RouterLink } from '@angular/router';
import { apiResource } from '../../core/api/api-resource';
import { EventTracker } from '../../core/analytics/event-tracker';
import { Apis } from '../../core/api/apis';
import { cursorPager } from '../../core/api/cursor-pager';
import type { Question } from '../../core/api/models';
import { AuthStore } from '../../core/auth/auth.store';
import { EmbedUrlPipe } from '../../core/format/embed-url.pipe';
import { formatMoney } from '../../core/format/format';
import { CompactPipe, PluralPipe, ShortDatePipe } from '../../core/format/format.pipes';
import { CartStore } from '../../core/stores/cart.store';
import { describeError } from '../../core/http/api-error';
import { ToastService } from '../../core/toast.service';
import { Avatar } from '../../ui/avatar';
import { BookingCalendar } from '../../ui/booking-calendar';
import { Icon } from '../../ui/icon';
import { LoadMore } from '../../ui/load-more';
import { OfferTile, offerPrice } from '../../ui/offer-tile';
import { Rating } from '../../ui/rating';
import { Sheet } from '../../ui/sheet';
import { StateView } from '../../ui/state-view';
import { Thumb } from '../../ui/thumb';

type Tab = 'opis' | 'parametry' | 'pytania' | 'opinie';

/**
 * Screen04 Karta oferty — produkt (galeria z filmem, cena, Kup teraz / Dodaj do koszyka / Napisz / Zadzwoń, pytania)
 * albo usługa (cennik „od…”, BookingCalendar, Zarezerwuj termin). Web: dwie kolumny z „Następne” po prawej.
 * Serwisy: catalog, tiktok-integration (film), engagement (pytania, opinie, polub, zgłoś), channel (sprzedawca, obserwuj),
 * feed („Następne”, zdarzenia), cart, chat, identity (zapisz), shipping (koszt dostawy), booking (sloty), analytics.
 */
@Component({
  selector: 'r-offer-page',
  imports: [FormsModule, RouterLink, Icon, Avatar, Thumb, LoadMore, OfferTile, Rating, StateView, BookingCalendar, Sheet, CompactPipe, PluralPipe, ShortDatePipe, EmbedUrlPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .media { margin: 0 -16px; position: relative; }
    .media iframe { position: absolute; inset: 0; width: 100%; height: 100%; border: 0; border-radius: inherit; }
    @media (min-width: 900px) { .media { margin: 0; } }
    .slides { display: flex; overflow-x: auto; scroll-snap-type: x mandatory; scrollbar-width: none; border-radius: var(--radius-lg); }
    .slides::-webkit-scrollbar { display: none; }
    .slides:focus-visible { outline: 3px solid var(--focus); outline-offset: 2px; }
    .slide { flex: 0 0 100%; scroll-snap-align: start; }
    .nav { position: absolute; top: 50%; transform: translateY(-50%); background: var(--surface-raised); box-shadow: var(--shadow-card); }
    .nav.prev { left: 8px; } .nav.next { right: 8px; }
    .nav.prev r-icon { transform: rotate(180deg); }
    .status-row { display: flex; gap: 6px; flex-wrap: wrap; margin-top: 12px; }
    .price-lg { font: 800 28px/34px var(--font-sans); }
    .q { display: flex; gap: 8px; align-items: flex-start; margin-top: 12px; }
    .ans { margin: 8px 0 0 40px; }
    .q-actions { display: flex; gap: 12px; margin-top: 4px; }
    .q-actions button { border: 0; background: none; cursor: pointer; color: var(--ink-muted); font: 600 13px/18px var(--font-sans); min-height: 32px; padding: 0; }
    .sticky-cta { position: sticky; bottom: 76px; margin: 16px -16px 0; z-index: 10; }
    .kv { grid-template-columns: 160px 1fr; }
    .menu { position: relative; }
    .menu-pop { position: absolute; right: 0; top: 100%; z-index: 20; min-width: 200px; padding: 6px; }
    .menu-pop button { display: flex; gap: 8px; align-items: center; width: 100%; min-height: 44px; border: 0; background: none; cursor: pointer; color: var(--ink); padding: 0 10px; border-radius: var(--radius-sm); }
    .menu-pop button:hover { background: var(--surface-muted); }
    .bars { display: grid; gap: 4px; }
    .bar { display: grid; grid-template-columns: 24px 1fr 48px; gap: 8px; align-items: center; font: 600 13px/18px var(--font-sans); }
    .bar i { display: block; height: 8px; border-radius: 4px; background: var(--brand); }
  `,
  template: `
    <div class="page">
      <r-state [res]="offerRes" notFoundTitle="Nie znaleźliśmy tej oferty">
        @if (offerRes.value(); as o) {
          <div class="two-col">
            <div>
              @let embed = video.value()?.embedUrl | embedUrl;
              @let slideCount = o.photos.length + (embed ? 1 : 0);
              <div class="media">
                <div class="slides" #slides (scroll)="onSlidesScroll(slides)" [attr.tabindex]="slideCount > 1 ? 0 : null"
                  role="region" aria-roledescription="galeria" [attr.aria-label]="'Galeria oferty, ' + slideCount + ' ' + (slideCount | plural: 'element' : 'elementy' : 'elementów')">
                  @if (embed) {
                    <div class="slide"><div [class]="'r-thumb m' + o.tone"><iframe [src]="embed" [title]="'Film: ' + o.title" allow="encrypted-media; picture-in-picture" loading="lazy"></iframe></div></div>
                  }
                  @for (ph of o.photos; track $index; let i = $index) {
                    <div class="slide" [attr.aria-label]="'Zdjęcie ' + (i + 1) + ' z ' + o.photos.length">
                      <r-thumb [tone]="o.tone" [placeholder]="o.placeholder" [src]="ph.url" [alt]="ph.altText || o.title"
                        [video]="i === 0 && !embed && !!o.videoId" [durationSec]="i === 0 && !embed ? (video.value()?.durationSec ?? o.videoDurationSec) : null" />
                    </div>
                  } @empty {
                    @if (!embed) {
                      <div class="slide"><r-thumb [tone]="o.tone" [placeholder]="video.value() ? 'Wideo: ' + video.value()!.title : o.placeholder" [video]="!!o.videoId"
                        [label]="o.videoId ? null : 'Zdjęcie'" [durationSec]="video.value()?.durationSec ?? o.videoDurationSec" /></div>
                    }
                  }
                </div>
                @if (slideCount > 1) {
                  <span class="r-badge br" aria-hidden="true">{{ slide() + 1 }}/{{ slideCount }}</span>
                  @if (slide() > 0) { <button type="button" class="r-btn icon sm nav prev" (click)="goToSlide(slides, slide() - 1)" aria-label="Poprzednie zdjęcie"><r-icon name="chevron" [size]="20" /></button> }
                  @if (slide() < slideCount - 1) { <button type="button" class="r-btn icon sm nav next" (click)="goToSlide(slides, slide() + 1)" aria-label="Następne zdjęcie"><r-icon name="chevron" [size]="20" /></button> }
                }
              </div>

              <div class="status-row">
                <span class="r-status ok">{{ o.type === 'SERVICE' ? 'Usługa' : o.condition }}</span>
                @for (t of o.tags; track t) { <span class="r-status">{{ t }}</span> }
                @if (o.status !== 'PUBLISHED') { <span class="r-status warn">{{ o.status === 'DRAFT' ? 'Szkic' : 'Wstrzymana' }}</span> }
              </div>

              <div class="row" style="align-items:flex-start;margin:8px 0 2px">
                <h1 class="t-h1 grow" style="font-size:21px;line-height:27px">{{ o.title }}</h1>
                <button type="button" class="r-btn icon ghost sm" (click)="toggleSave()" [attr.aria-pressed]="saved()" [attr.aria-label]="saved() ? 'Usuń z zapisanych' : 'Zapisz ofertę'"><r-icon name="heart" [size]="20" [tone]="saved() ? 'dangerc' : ''" /></button>
                <div class="menu">
                  <button type="button" class="r-btn icon ghost sm" (click)="menuOpen.set(!menuOpen())" [attr.aria-expanded]="menuOpen()" aria-label="Więcej opcji"><r-icon name="more" [size]="20" /></button>
                  @if (menuOpen()) {
                    <div class="r-card menu-pop" role="menu">
                      <button type="button" role="menuitem" (click)="like()"><r-icon name="like" [size]="20" />{{ liked() ? 'Cofnij polubienie' : 'Polub' }}</button>
                      <button type="button" role="menuitem" (click)="share()"><r-icon name="share" [size]="20" />Udostępnij</button>
                      @if (!isOwn()) { <button type="button" role="menuitem" (click)="notInterested()"><r-icon name="close" [size]="20" />Nie interesuje mnie</button> }
                      @if (!isOwn()) { <button type="button" role="menuitem" (click)="openReport('OFFER', id()); menuOpen.set(false)"><r-icon name="flag" [size]="20" />Zgłoś ofertę</button> }
                    </div>
                  }
                </div>
              </div>

              <div class="only-mobile">
                <div class="price-lg">{{ price() }}</div>
                @if (o.type === 'PRODUCT') { <div class="r-meta"><r-icon name="truck" [size]="14" /> {{ deliveryText() }}</div> }
              </div>

              <hr class="hr" />
              <div class="row">
                <a [routerLink]="['/kanal', o.channel.handle]"><r-avatar [name]="o.channel.name" [src]="o.channel.avatarUrl" /></a>
                <div class="grow">
                  <a [routerLink]="['/kanal', o.channel.handle]"><b>{{ o.channel.name }}</b></a>
                  @if (o.channel.verified) { <r-icon name="shield" [size]="14" tone="brandc" /><span class="sr-only">(zweryfikowany)</span> }
                  <div class="r-meta"><r-rating [rating]="o.rating" /> · {{ (channel.value()?.followersCount ?? 0) | compact }} {{ channel.value()?.followersCount | plural: 'obserwujący' : 'obserwujących' : 'obserwujących' }}</div>
                </div>
                @if (!isOwn()) {
                  <button type="button" class="r-btn sm" [class.secondary]="channel.value()?.following" (click)="toggleFollow()">{{ channel.value()?.following ? 'Obserwujesz' : 'Obserwuj' }}</button>
                }
              </div>
              <hr class="hr" />

              @if (o.type === 'SERVICE') {
                <section aria-labelledby="cal-h" class="only-mobile">
                  <span id="cal-h" class="sr-only">Wybierz termin</span>
                  <r-booking-calendar [slots]="slots.value() ?? []" [(month)]="month" [(selectedSlot)]="slot" />
                </section>
              }

              <div class="r-tabs" role="tablist" aria-label="Szczegóły oferty">
                <button type="button" role="tab" [class.on]="tab() === 'opis'" [attr.aria-selected]="tab() === 'opis'" (click)="tab.set('opis')">Opis</button>
                <button type="button" role="tab" [class.on]="tab() === 'parametry'" [attr.aria-selected]="tab() === 'parametry'" (click)="tab.set('parametry')">Parametry</button>
                <button type="button" role="tab" [class.on]="tab() === 'pytania'" [attr.aria-selected]="tab() === 'pytania'" (click)="tab.set('pytania')">Pytania ({{ questions.value()?.items?.length ?? o.questionsCount }})</button>
                <button type="button" role="tab" [class.on]="tab() === 'opinie'" [attr.aria-selected]="tab() === 'opinie'" (click)="tab.set('opinie')">Opinie ({{ o.rating.count | compact }})</button>
              </div>

              <div role="tabpanel" style="padding-top:12px" id="pytania">
                @switch (tab()) {
                  @case ('opis') {
                    <p style="white-space:pre-line">{{ o.description || 'Sprzedawca nie dodał opisu.' }}</p>
                    @if (o.service; as s) {
                      <dl class="kv" style="margin-top:12px"><dt>Obszar działania</dt><dd>{{ s.area }}</dd><dt>Czas realizacji</dt><dd>ok. {{ s.durationMin / 60 }} godz.</dd><dt>Zaliczka</dt><dd>{{ s.depositPercent ? s.depositPercent + '% przy rezerwacji' : 'Płatność po wykonaniu' }}</dd></dl>
                    }
                  }
                  @case ('parametry') {
                    @if (o.params.length) {
                      <dl class="kv">
                        @if (o.categoryPath.length) { <dt>Kategoria</dt><dd>{{ o.categoryPath.join(' › ') }}</dd> }
                        @for (p of o.params; track p.label) { <dt>{{ p.label }}</dt><dd>{{ p.value }}</dd> }
                        @if (o.stock !== null && o.stock !== undefined) { <dt>Dostępność</dt><dd>{{ o.stock > 0 ? o.stock + ' szt.' : 'Brak w magazynie' }}</dd> }
                      </dl>
                    } @else { <p class="t-cap">Brak parametrów.</p> }
                  }
                  @case ('pytania') {
                    <div class="row" style="justify-content:space-between">
                      <h2 class="t-h3" style="font-size:16px">Pytania do oferty</h2>
                      <div class="r-chips" role="radiogroup" aria-label="Sortowanie pytań">
                        <button type="button" class="r-chip" role="radio" [class.on]="qSort() === 'newest'" [attr.aria-checked]="qSort() === 'newest'" (click)="qSort.set('newest')">Najnowsze</button>
                        <button type="button" class="r-chip" role="radio" [class.on]="qSort() === 'useful'" [attr.aria-checked]="qSort() === 'useful'" (click)="qSort.set('useful')">Przydatne</button>
                      </div>
                    </div>
                    @if (!isOwn()) {
                      <form class="row" style="margin-top:12px" (ngSubmit)="ask()">
                        <label class="r-input grow"><span class="sr-only">Twoje pytanie</span><input name="question" placeholder="Zadaj pytanie sprzedawcy" [(ngModel)]="question" maxlength="500" /></label>
                        <button type="submit" class="r-btn sm" [disabled]="!question.trim()">Zapytaj</button>
                      </form>
                    }
                    <r-state [res]="questions" emptyTitle="Brak pytań" emptyText="Zapytaj o stan, wyposażenie albo dostawę." emptyIcon="comment">
                      @for (q of questions.value()?.items ?? []; track q.id) {
                        <div class="q">
                          <r-avatar [name]="q.author.name" size="sm" />
                          <div class="grow">
                            <div class="r-meta"><b style="color:var(--ink)">{{ q.author.name }}</b> · {{ q.createdAt | shortDate }}</div>
                            @if (editing() === q.id) {
                              <form class="row" (ngSubmit)="saveEdit(q)"><label class="r-input grow"><span class="sr-only">Edytuj pytanie</span><input name="edit" [(ngModel)]="editText" /></label><button type="submit" class="r-btn sm">Zapisz</button></form>
                            } @else { <div>{{ q.text }}</div> }
                            <div class="q-actions">
                              <button type="button" (click)="likeQuestion(q)"><r-icon name="like" [size]="14" /> Przydatne ({{ q.likes }})</button>
                              @if (q.mine) {
                                @if (!q.answer) { <button type="button" (click)="editing.set(q.id); editText = q.text">Edytuj</button> }
                                <button type="button" (click)="deleteQuestion(q)">Usuń</button>
                              }
                              @if (!q.mine) { <button type="button" (click)="openReport('QUESTION', q.id)">Zgłoś</button> }
                              @if (isOwn() && !q.answer) { <button type="button" (click)="answering.set(q.id)">Odpowiedz</button> }
                            </div>
                            @if (answering() === q.id) {
                              <form class="row" (ngSubmit)="answer(q)"><label class="r-input grow"><span class="sr-only">Odpowiedź</span><input name="ans" [(ngModel)]="answerText" placeholder="Twoja odpowiedź" /></label><button type="submit" class="r-btn sm">Wyślij</button></form>
                            }
                          </div>
                        </div>
                        @if (q.answer; as a) {
                          <div class="q ans">
                            <r-avatar [name]="o.channel.name" size="sm" />
                            <div class="grow"><div class="r-meta"><b style="color:var(--ink)">Sprzedawca</b> <r-icon name="shield" [size]="14" tone="brandc" /></div>{{ a.text }}</div>
                          </div>
                        }
                      }
                    </r-state>
                  }
                  @case ('opinie') {
                    @if (ratingSummary.value(); as rs) {
                      <div class="row" style="align-items:flex-start;gap:16px;margin-bottom:12px">
                        <div><div class="t-display">{{ rs.average.toFixed(1).replace('.', ',') }}</div><div class="t-cap">{{ rs.count | compact }} opinii</div></div>
                        <div class="bars grow" aria-label="Rozkład ocen">
                          @for (s of stars; track s) {
                            <div class="bar"><span>{{ s }}★</span><i [style.width.%]="rs.count ? (rs.distribution[s] / rs.count) * 100 : 0"></i><span class="muted">{{ rs.distribution[s] | compact }}</span></div>
                          }
                        </div>
                      </div>
                    }
                    <r-state [res]="reviews" emptyTitle="Brak opinii" emptyIcon="star">
                      @for (r of reviews.value()?.items ?? []; track r.id) {
                        <div class="list-row" style="align-items:flex-start;flex-direction:column;gap:4px">
                          <div class="row"><r-avatar [name]="r.author.name" size="sm" /><b>{{ r.author.name }}</b><span class="r-meta">· {{ r.rating }}/5 · {{ r.createdAt | shortDate }}</span>@if (r.verifiedPurchase) { <span class="r-status ok">Zweryfikowany zakup</span> }</div>
                          <p>{{ r.text }}</p>
                          <div class="q-actions"><button type="button" (click)="openReport('REVIEW', r.id)">Zgłoś</button></div>
                          @if (r.reply) { <p class="r-meta" style="margin-left:40px"><b style="color:var(--ink)">Odpowiedź sprzedawcy:</b> {{ r.reply.text }}</p> }
                        </div>
                      }
                    </r-state>
                  }
                }
              </div>
            </div>

            <aside>
              <div class="r-card only-web">
                <div class="price-lg">{{ price() }}</div>
                @if (o.status !== 'PUBLISHED' && !isOwn()) { <p class="r-error" role="status" style="margin:8px 0 0">Oferta chwilowo niedostępna. Sprzedawca ją wstrzymał.</p> }
                @if (o.type === 'PRODUCT') {
                  <div class="r-meta"><r-icon name="truck" [size]="14" /> {{ deliveryText() }}</div>
                  @if (!isOwn()) {
                    <button type="button" class="r-btn accent block" style="margin-top:12px" (click)="buyNow()" [disabled]="o.stock === 0 || o.status !== 'PUBLISHED'">Kup teraz</button>
                    <button type="button" class="r-btn secondary block" style="margin-top:8px" (click)="addToCart()" [disabled]="o.stock === 0 || o.status !== 'PUBLISHED'">Dodaj do koszyka</button>
                  }
                } @else {
                  <div style="margin-top:12px"><r-booking-calendar [slots]="slots.value() ?? []" [(month)]="month" [(selectedSlot)]="slot" /></div>
                  @if (!isOwn()) {
                    <button type="button" class="r-btn accent block" style="margin-top:12px" (click)="book()" [disabled]="o.status !== 'PUBLISHED'"><r-icon name="calendar" [size]="20" />Zarezerwuj termin</button>
                  }
                }
                @if (!isOwn()) {
                  <div class="row" style="margin-top:8px">
                    <button type="button" class="r-btn ghost grow" (click)="message()" [disabled]="o.status !== 'PUBLISHED'"><r-icon name="chat" [size]="20" />Napisz</button>
                    <a class="r-btn ghost grow" [attr.href]="phoneHref()" (click)="callClick($event)"><r-icon name="phone" [size]="20" />Zadzwoń</a>
                  </div>
                } @else {
                  <a class="r-btn secondary block" style="margin-top:12px" [routerLink]="['/sprzedawca/oferta', o.id, 'edycja']">Edytuj ofertę</a>
                }
              </div>
              <div class="t-over" style="margin:16px 0 8px">Następne</div>
              <r-state [res]="related">
                <div class="col" style="gap:12px">
                  @for (r of relatedPager.items(); track r.id) { <r-offer-tile [offer]="r" variant="row" /> }
                </div>
                <r-load-more [visible]="relatedPager.hasMore()" [loading]="relatedPager.loading()" [failed]="relatedPager.failed()" (more)="relatedPager.loadMore()" />
              </r-state>
            </aside>
          </div>

          @if (!isOwn()) {
            @if (o.status !== 'PUBLISHED') { <p class="r-error only-mobile" role="status" style="margin:16px 0 0;text-align:center">Oferta chwilowo niedostępna. Sprzedawca ją wstrzymał.</p> }
            <div class="sticky-cta only-mobile">
              <button type="button" class="r-btn icon ghost" (click)="message()" [disabled]="o.status !== 'PUBLISHED'" aria-label="Napisz do sprzedawcy"><r-icon name="chat" /></button>
              <a class="r-btn icon ghost" [attr.href]="phoneHref()" (click)="callClick($event)" aria-label="Zadzwoń do sprzedawcy"><r-icon name="phone" /></a>
              @if (o.type === 'PRODUCT') {
                <button type="button" class="r-btn icon ghost" (click)="addToCart()" [disabled]="o.stock === 0 || o.status !== 'PUBLISHED'" aria-label="Dodaj do koszyka"><r-icon name="cart" /></button>
                <button type="button" class="r-btn accent grow" (click)="buyNow()" [disabled]="o.stock === 0 || o.status !== 'PUBLISHED'">Kup teraz</button>
              } @else {
                <button type="button" class="r-btn accent grow" (click)="book()" [disabled]="o.status !== 'PUBLISHED'"><r-icon name="calendar" [size]="20" />Zarezerwuj termin</button>
              }
            </div>
          }
        }
      </r-state>
    </div>

    @if (reportOpen()) {
      <r-sheet [title]="reportTitle()" (closed)="reportOpen.set(false)">
        <p class="t-cap" style="margin-bottom:12px">Zgłoszenie trafi do moderacji. Autor nie zobaczy, kto zgłosił.</p>
        @for (r of reportReasons(); track r) {
          <label class="r-check-row"><input type="radio" class="sr-only" name="reason" [checked]="reportReason() === r" (change)="reportReason.set(r)" /><span class="r-rd" [class.on]="reportReason() === r" aria-hidden="true"></span>{{ r }}</label>
        }
        <button type="button" class="r-btn block" style="margin-top:12px" [disabled]="!reportReason()" (click)="report()">Wyślij zgłoszenie</button>
      </r-sheet>
    }
  `,
})
export class OfferPage {
  readonly id = input.required<string>();
  /** ?tab=pytania (link z powiadomienia) otwiera zakładkę od razu. */
  readonly tabParam = input<string | undefined>(undefined, { alias: 'tab' });
  private readonly api = inject(Apis);
  private readonly tracker = inject(EventTracker);
  private readonly auth = inject(AuthStore);
  private readonly cart = inject(CartStore);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);

  protected readonly stars = ['5', '4', '3', '2', '1'] as const;
  protected readonly tab = signal<Tab>('opis');
  protected readonly qSort = signal<'newest' | 'useful'>('newest');
  protected readonly menuOpen = signal(false);
  protected readonly reportOpen = signal(false);
  protected readonly reportReason = signal<string | null>(null);
  private readonly reportTarget = signal<{ type: 'OFFER' | 'QUESTION' | 'REVIEW'; id: string }>({ type: 'OFFER', id: '' });
  protected readonly reportTitle = computed(() => ({ OFFER: 'Zgłoś ofertę', QUESTION: 'Zgłoś pytanie', REVIEW: 'Zgłoś opinię' })[this.reportTarget().type]);
  protected readonly reportReasons = computed(() => this.reportTarget().type === 'OFFER'
    ? ['Oszustwo lub podróbka', 'Zabroniony produkt lub usługa', 'Niezgodny opis lub zdjęcia', 'Spam', 'Inny powód']
    : ['Wulgarne lub obraźliwe treści', 'Spam lub reklama', 'Nieprawdziwe informacje', 'Inny powód']);
  protected readonly saved = signal(false);
  protected readonly liked = signal(false);
  /** Bieżący slajd galerii (film i zdjęcia); liczony z przewinięcia, więc działa też przy przesuwaniu palcem. */
  protected readonly slide = signal(0);
  private readonly slides = viewChild<ElementRef<HTMLElement>>('slides');
  protected readonly editing = signal<string | null>(null);
  protected readonly answering = signal<string | null>(null);
  protected readonly month = signal(new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  protected readonly slot = signal<string | null>(null);
  protected question = '';
  protected editText = '';
  protected answerText = '';

  protected readonly offerRes = apiResource({ params: () => this.id(), stream: ({ params }) => this.api.catalog.getOffer(params) });
  private readonly offer = computed(() => this.offerRes.value());
  protected readonly video = apiResource({ params: () => this.offer()?.videoId ?? undefined, stream: ({ params }) => this.api.tiktok.getVideo(params) });
  protected readonly channel = apiResource({ params: () => this.offer()?.channel.id, stream: ({ params }) => this.api.channel.getChannel(params) });
  protected readonly about = apiResource({ params: () => this.offer()?.channel.id, stream: ({ params }) => this.api.channel.getAbout(params) });
  /** Pytania i „Następne” tylko dla istniejącej oferty: usunięta daje 404 i nie ma o co pytać engagement ani feed. */
  protected readonly questions = apiResource({ params: () => (this.offer() ? { id: this.id(), sort: this.qSort() } : undefined), stream: ({ params }) => this.api.engagement.listQuestions(params.id, params.sort) });
  protected readonly reviews = apiResource({ params: () => (this.tab() === 'opinie' ? this.offer()?.channel.id : undefined), stream: ({ params }) => this.api.engagement.listReviews(params) });
  protected readonly ratingSummary = apiResource({ params: () => (this.tab() === 'opinie' ? this.offer()?.channel.id : undefined), stream: ({ params }) => this.api.engagement.getRatingSummary(params) });
  protected readonly related = apiResource({ params: () => (this.offer() ? this.id() : undefined), stream: ({ params }) => this.api.feed.getRelatedOffers(params) });
  protected readonly relatedPager = cursorPager(() => this.related.value(), (cursor) => this.api.feed.getRelatedOffers(this.id(), cursor), (o) => o.id);
  protected readonly shipping = apiResource({
    params: () => (this.offer()?.type === 'PRODUCT' ? this.id() : undefined),
    stream: ({ params }) => this.api.shipping.listShippingMethods([params]),
  });
  protected readonly slots = apiResource({
    params: () => (this.offer()?.type === 'SERVICE' ? { id: this.id(), month: this.month() } : undefined),
    stream: ({ params }) => {
      const from = params.month;
      const to = new Date(from.getFullYear(), from.getMonth() + 1, 0, 23, 59);
      return this.api.booking.listFreeSlots(params.id, from.toISOString(), to.toISOString());
    },
  });
  /** Czy oferta jest zapisana: 204 albo 404 (jedno zapytanie, a nie pierwsza strona listy zapisanych). */
  private readonly savedCheck = apiResource({
    params: () => (this.auth.isLoggedIn() ? this.id() : undefined),
    stream: ({ params }) => this.api.identity.isOfferSaved(params).pipe(map(() => true), catchError((e) => (e?.status === 404 ? of(false) : throwError(() => e)))),
  });

  protected readonly price = computed(() => (this.offer() ? offerPrice(this.offer()!) : ''));
  protected readonly isOwn = computed(() => !!this.offer() && this.offer()!.channel.id === this.auth.user()?.channelId);
  protected readonly deliveryText = computed(() => {
    const cheapest = (this.shipping.value() ?? []).filter((m) => m.price.amount > 0).sort((a, b) => a.price.amount - b.price.amount)[0];
    const d = this.offer()?.delivery;
    if (cheapest) return `Dostawa od ${formatMoney(cheapest.price)} · ${cheapest.eta} u Ciebie`;
    return d ? `Dostawa od ${formatMoney(d.fromPrice)} · ${d.eta}` : 'Zapytaj o dostawę';
  });
  protected readonly phoneHref = computed(() => (this.about.value()?.phone ? `tel:${this.about.value()!.phone!.replace(/\s/g, '')}` : null));

  constructor() {
    effect(() => {
      const wanted = this.tabParam();
      if (wanted === 'opis' || wanted === 'parametry' || wanted === 'pytania' || wanted === 'opinie') this.tab.set(wanted);
    });
    effect(() => {
      const liked = this.offer()?.liked;
      if (liked != null) this.liked.set(liked);
    });
    effect(() => {
      this.saved.set(this.savedCheck.value() ?? false);
    });
    effect(() => {
      const o = this.offer();
      if (!o) return;
      // Inna oferta w tym samym komponencie: galeria wraca na początek.
      this.slide.set(0);
      untracked(() => this.slides()?.nativeElement.scrollTo({ left: 0 }));
      this.api.feed.recordEvents([{ type: 'VIEW', offerId: o.id }]).subscribe({ error: () => undefined });
      this.tracker.track('OFFER_VIEW', o.id);
    });
    effect(() => {
      // Film pokazany w galerii oferty (odtwarzacz osadzony): raz na ofertę w sesji.
      const o = this.offer();
      if (o && this.video.value()?.embedUrl) this.tracker.track('VIDEO_PLAY', o.id, { once: true });
    });
  }

  private requireLogin(): boolean {
    if (this.auth.isLoggedIn()) return true;
    void this.router.navigate(['/logowanie'], { queryParams: { next: this.router.url } });
    return false;
  }

  protected addToCart(): void {
    this.cart.add(this.id());
  }

  protected buyNow(): void {
    if (!this.requireLogin()) return;
    this.api.analytics.recordEvents([{ type: 'BUY_NOW_CLICK', offerId: this.id(), at: new Date().toISOString() }]).subscribe({ error: () => undefined });
    void this.router.navigate(['/zamowienie'], { queryParams: { offerId: this.id(), qty: 1 } });
  }

  protected book(): void {
    if (!this.requireLogin()) return;
    if (!this.slot()) {
      this.toast.show('Wybierz dzień i godzinę w kalendarzu', 'info');
      return;
    }
    void this.router.navigate(['/rezerwacja', this.id()], { queryParams: { start: this.slot() } });
  }

  protected message(): void {
    if (!this.requireLogin()) return;
    this.api.chat.createChat(this.id()).subscribe({ next: (chat) => void this.router.navigate(['/wiadomosci', chat.id]), error: (e) => this.toast.error(e) });
  }

  protected callClick(event: Event): void {
    if (!this.phoneHref()) {
      event.preventDefault();
      this.toast.show('Sprzedawca nie udostępnił numeru telefonu. Napisz wiadomość.', 'info');
    }
  }

  protected onSlidesScroll(el: HTMLElement): void {
    this.slide.set(el.clientWidth ? Math.round(el.scrollLeft / el.clientWidth) : 0);
  }

  protected goToSlide(el: HTMLElement, i: number): void {
    el.scrollTo({ left: i * el.clientWidth, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }

  protected toggleSave(): void {
    if (!this.requireLogin()) return;
    const on = this.saved();
    (on ? this.api.identity.unsaveOffer(this.id()) : this.api.identity.saveOffer(this.id())).subscribe({
      next: () => {
        this.saved.set(!on);
        this.toast.show(on ? 'Usunięto z zapisanych' : 'Zapisano ofertę');
      },
      error: (e) => this.toast.error(e),
    });
  }

  protected like(): void {
    this.menuOpen.set(false);
    if (!this.requireLogin()) return;
    const on = this.liked();
    (on ? this.api.engagement.unlikeOffer(this.id()) : this.api.engagement.likeOffer(this.id())).subscribe({ next: () => this.liked.set(!on), error: (e) => this.toast.error(e) });
  }

  protected share(): void {
    this.menuOpen.set(false);
    navigator.clipboard?.writeText(location.href).then(() => this.toast.show('Link skopiowany'), () => this.toast.show(location.href, 'info'));
  }

  /** Zdarzenie dla feedu: oferta znika z poleceń zalogowanego (feed-service pomija ją na Starcie). */
  protected notInterested(): void {
    this.menuOpen.set(false);
    if (!this.requireLogin()) return;
    this.api.feed.recordEvents([{ type: 'NOT_INTERESTED', offerId: this.id() }]).subscribe({
      next: () => this.toast.show('Nie pokażemy Ci tej oferty w poleceniach'),
      error: (e) => this.toast.error(e),
    });
  }

  protected openReport(type: 'OFFER' | 'QUESTION' | 'REVIEW', id: string): void {
    if (!this.requireLogin()) return;
    this.reportTarget.set({ type, id });
    this.reportReason.set(null);
    this.reportOpen.set(true);
  }

  protected report(): void {
    const t = this.reportTarget();
    this.api.engagement.createReport({ targetType: t.type, targetId: t.id, reason: this.reportReason()! }).subscribe({
      next: () => {
        this.reportOpen.set(false);
        this.toast.show('Dziękujemy, zgłoszenie trafiło do moderacji');
      },
      error: (e) => {
        const view = describeError(e);
        // 409 to „już zgłoszone” albo „własna treść”: sam powód, bez przedrostka o błędzie zapisu.
        if (view.status === 409) this.toast.show(view.detail, 'error');
        else this.toast.error(e);
      },
    });
  }

  protected toggleFollow(): void {
    if (!this.requireLogin()) return;
    const c = this.channel.value();
    if (!c) return;
    (c.following ? this.api.channel.unfollow(c.id) : this.api.channel.follow(c.id)).subscribe({ next: () => this.channel.reload(), error: (e) => this.toast.error(e) });
  }

  protected ask(): void {
    if (!this.requireLogin()) return;
    this.api.engagement.createQuestion(this.id(), this.question.trim()).subscribe({
      next: () => {
        this.question = '';
        this.toast.show('Pytanie wysłane — sprzedawca dostanie powiadomienie');
        this.questions.reload();
      },
      error: (e) => this.toast.error(e),
    });
  }

  protected likeQuestion(q: Question): void {
    if (!this.requireLogin()) return;
    this.api.engagement.likeQuestion(q.id).subscribe({ next: () => this.questions.reload(), error: (e) => this.toast.error(e) });
  }

  protected saveEdit(q: Question): void {
    this.api.engagement.updateQuestion(q.id, this.editText).subscribe({
      next: () => {
        this.editing.set(null);
        this.questions.reload();
      },
      error: (e) => this.toast.error(e),
    });
  }

  protected deleteQuestion(q: Question): void {
    this.api.engagement.deleteQuestion(q.id).subscribe({ next: () => this.questions.reload(), error: (e) => this.toast.error(e) });
  }

  protected answer(q: Question): void {
    this.api.engagement.answerQuestion(q.id, this.answerText).subscribe({
      next: () => {
        this.answering.set(null);
        this.answerText = '';
        this.questions.reload();
      },
      error: (e) => this.toast.error(e),
    });
  }
}
