import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { Channel } from '../core/api/models';
import { CompactPipe, NumberPipe, PluralPipe } from '../core/format/format.pipes';
import { Avatar } from './avatar';
import { Icon } from './icon';
import { Rating } from './rating';

/**
 * Nagłówek kanału sprzedawcy (wzór kanału YouTube): baner, awatar nachodzący na baner, nazwa ze znakiem weryfikacji,
 * statystyki (obserwujący, oferty, ocena), „Obserwuj” + dzwonek. Po obserwowaniu przycisk jest wtórny: „Obserwujesz”.
 */
@Component({
  selector: 'r-channel-header',
  imports: [RouterLink, Avatar, Icon, Rating, CompactPipe, NumberPipe, PluralPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { style: 'display:block' },
  styles: `
    .banner { height: 96px; margin: 0 -16px; border-radius: 0; }
    .head { display: flex; gap: 12px; align-items: flex-end; margin-top: -26px; position: relative; }
    .actions { display: flex; gap: 8px; margin-top: 10px; }
    @media (min-width: 800px) {
      .banner { height: 160px; margin: 0; border-radius: var(--radius-lg); }
      .head { gap: 20px; margin-top: -28px; padding-left: 16px; }
      .actions { margin-top: 0; }
      .wrap { display: flex; align-items: flex-end; gap: 16px; }
    }
  `,
  template: `
    @let c = channel();
    <div class="banner m2">
      @if (c.bannerUrl) { <img [src]="c.bannerUrl" alt="" /> } @else { <span aria-hidden="true">Baner kanału</span> }
    </div>
    <div class="wrap">
      <div class="head grow">
        <span class="only-mobile"><r-avatar [name]="c.name" [src]="c.avatarUrl" size="lg" /></span>
        <span class="only-web"><r-avatar [name]="c.name" [src]="c.avatarUrl" size="xl" /></span>
        <div class="grow" style="padding-bottom:6px">
          <h1 class="t-h1">
            {{ c.name }}
            @if (c.verified) { <r-icon name="shield" [size]="20" tone="brandc" /><span class="sr-only">(zweryfikowany sprzedawca)</span> }
          </h1>
          <div class="t-cap">
            &#64;{{ c.handle }} · {{ c.followersCount | compact }} {{ c.followersCount | plural: 'obserwujący' : 'obserwujących' : 'obserwujących' }} · {{ c.offersCount | num }} {{ c.offersCount | plural: 'oferta' : 'oferty' : 'ofert' }} · <r-rating [rating]="c.rating" />
          </div>
        </div>
      </div>
      <div class="actions">
        @if (!own()) {
          <button type="button" class="r-btn grow" [class.secondary]="c.following" (click)="followToggle.emit()" [attr.aria-pressed]="!!c.following">
            {{ c.following ? 'Obserwujesz' : 'Obserwuj' }}
          </button>
          @if (c.following) {
            <button type="button" class="r-btn icon ghost" (click)="bellToggle.emit()" [attr.aria-pressed]="!!c.notificationsOn"
              [attr.aria-label]="c.notificationsOn ? 'Wyłącz powiadomienia o nowych ofertach' : 'Włącz powiadomienia o nowych ofertach'">
              <r-icon name="bell" [tone]="c.notificationsOn ? 'brandc' : ''" />
            </button>
          }
          <button type="button" class="r-btn icon ghost" (click)="message.emit()" aria-label="Napisz do sprzedawcy"><r-icon name="chat" /></button>
        } @else {
          <a class="r-btn secondary" routerLink="/sprzedawca/kanal">Edytuj kanał</a>
        }
      </div>
    </div>
    <p class="r-meta" style="color:var(--ink);margin:10px 0">{{ c.description }}</p>
  `,
})
export class ChannelHeader {
  readonly channel = input.required<Channel>();
  readonly own = input(false);
  readonly followToggle = output<void>();
  readonly bellToggle = output<void>();
  readonly message = output<void>();
}
