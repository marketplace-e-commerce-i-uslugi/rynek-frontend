import { NgTemplateOutlet } from '@angular/common';
import { afterNextRender, ChangeDetectionStrategy, Component, computed, DestroyRef, ElementRef, inject, input, output, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { EventTracker } from '../core/analytics/event-tracker';
import type { OfferCard } from '../core/api/models';
import { formatMoney, formatPriceFrom } from '../core/format/format';
import { ShortDatePipe, TimePipe } from '../core/format/format.pipes';
import { Avatar } from './avatar';
import { Icon } from './icon';
import { Rating } from './rating';
import { Thumb } from './thumb';

/**
 * OfferCard + ServiceCard z design systemu w jednym komponencie:
 *  - variant 'feed'   — miniatura 16:9, awatar, tytuł w 2 liniach, cena, metadane (Start, Obserwowane),
 *  - variant 'compact'— bez awatara (siatka kanału, „Następne”, wyniki web),
 *  - variant 'row'    — miniatura kwadratowa po lewej (wyniki mobile, „Następne” web).
 * Dla usług (type SERVICE): cena „od … zł/jedn.”, znacznik „Usługa” i linia „Najbliższy termin” / „Zapytaj o termin”.
 * Karta jest płaska; na web po najechaniu miniatura pokazuje pasek podglądu (bez animacji przy prefers-reduced-motion).
 */
@Component({
  selector: 'r-offer-tile',
  imports: [RouterLink, NgTemplateOutlet, Thumb, Avatar, Icon, Rating, ShortDatePipe, TimePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { style: 'display:block;min-width:0' },
  styles: `
    a.cover { display: block; border-radius: var(--radius-lg); }
    .r-offer:hover .r-title { text-decoration: underline; text-underline-offset: 3px; }
    .slot { display: flex; align-items: center; gap: 4px; }
  `,
  template: `
    @let o = offer();
    @if (variant() === 'row') {
      <article class="r-rowcard">
        <a class="cover" [routerLink]="['/oferta', o.id]" (click)="opened.emit(o)" [attr.aria-label]="o.title" tabindex="-1">
          <r-thumb [tone]="o.tone" [placeholder]="o.placeholder" [src]="o.thumbnailUrl" [badge]="badge()" [durationSec]="o.videoDurationSec" [video]="!!o.videoDurationSec" ratio="1" radius="var(--radius-md)" style="width:128px" />
        </a>
        <div class="grow">
          <h3 class="r-title"><a [routerLink]="['/oferta', o.id]" (click)="opened.emit(o)">{{ o.title }}</a></h3>
          <div class="r-price">{{ price() }}</div>
          <div class="r-meta">{{ o.channel.name }} · <r-rating [rating]="o.rating" /></div>
          <div class="r-meta"><r-icon name="pin" [size]="14" /> {{ o.location }}</div>
          @if (o.type === 'SERVICE') { <ng-container [ngTemplateOutlet]="slotTpl" /> }
        </div>
      </article>
    } @else {
      <article class="r-offer" [class.compact]="variant() === 'compact'" (mouseenter)="hover.set(true)" (mouseleave)="hover.set(false)">
        <a class="cover" [routerLink]="['/oferta', o.id]" (click)="opened.emit(o)" tabindex="-1" aria-hidden="true">
          <r-thumb [tone]="o.tone" [placeholder]="o.placeholder" [src]="o.thumbnailUrl" [badge]="badge()" [durationSec]="o.videoDurationSec" [video]="!!o.videoDurationSec" [progress]="hover() && o.videoDurationSec ? 38 : null" />
        </a>
        @if (variant() === 'compact') {
          <h3 class="r-title"><a [routerLink]="['/oferta', o.id]" (click)="opened.emit(o)">{{ o.title }}</a></h3>
          <div class="r-price">{{ price() }}</div>
          <div class="r-meta">{{ o.channel.name }} · <r-rating [rating]="o.rating" />@if (o.location) { · {{ o.location }}}</div>
          @if (o.type === 'SERVICE') { <ng-container [ngTemplateOutlet]="slotTpl" /> }
        } @else {
          <div class="r-offer-body">
            <a [routerLink]="['/kanal', o.channel.handle]" [attr.aria-label]="'Kanał ' + o.channel.name"><r-avatar [name]="o.channel.name" [src]="o.channel.avatarUrl" /></a>
            <div class="grow">
              <h3 class="r-title"><a [routerLink]="['/oferta', o.id]" (click)="opened.emit(o)">{{ o.title }}</a></h3>
              <div class="r-price">{{ price() }}</div>
              <div class="r-meta">
                {{ o.channel.name }}
                @if (o.channel.verified) { <r-icon name="shield" [size]="14" tone="brandc" /><span class="sr-only">(zweryfikowany)</span> }
                · <r-rating [rating]="o.rating" />@if (o.location) { · {{ o.location }}}
              </div>
              @if (o.type === 'SERVICE') { <ng-container [ngTemplateOutlet]="slotTpl" /> }
            </div>
          </div>
        }
      </article>
    }
    <ng-template #slotTpl>
      <div class="r-meta slot">
        <r-icon name="calendar" [size]="14" />
        @if (o.nextSlot) { Najbliższy termin: {{ o.nextSlot | shortDate }} {{ o.nextSlot | time }} } @else { Zapytaj o termin }
      </div>
    </ng-template>
  `,
})
export class OfferTile {
  readonly offer = input.required<OfferCard>();
  readonly variant = input<'feed' | 'compact' | 'row'>('feed');
  readonly opened = output<OfferCard>();
  protected readonly hover = signal(false);
  private readonly tracker = inject(EventTracker);

  constructor() {
    // Wyświetlenie oferty na liście: kafel widoczny w co najmniej połowie (raz na sesję strony, statystyki sprzedawcy).
    const host = inject<ElementRef<HTMLElement>>(ElementRef);
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      if (typeof IntersectionObserver === 'undefined') return;
      const observer = new IntersectionObserver((entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          this.tracker.track('OFFER_IMPRESSION', this.offer().id, { once: true });
          observer.disconnect();
        }
      }, { threshold: 0.5 });
      observer.observe(host.nativeElement);
      destroyRef.onDestroy(() => observer.disconnect());
    });
  }

  protected readonly badge = computed(() => (this.offer().type === 'SERVICE' ? 'Usługa' : this.offer().condition ?? null));
  protected readonly price = computed(() => offerPrice(this.offer()));
}

/** Cena karty: produkt „389,00 zł”, usługa „od 35 zł/m²”. */
export function offerPrice(o: Pick<OfferCard, 'type' | 'price' | 'priceUnit'>): string {
  return o.type === 'SERVICE' ? formatPriceFrom(o.price, o.priceUnit) : formatMoney(o.price);
}
