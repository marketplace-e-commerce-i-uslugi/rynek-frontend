import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import type { ChatMessage } from '../core/api/models';
import { DateTimePipe, MoneyPipe, TimePipe } from '../core/format/format.pipes';

/** Dymek czatu: własny w brand / on-brand, rozmówcy w surface-muted. Status doręczenia tekstem („Wysłano”, „Przeczytano”). */
@Component({
  selector: 'r-chat-bubble',
  imports: [TimePipe, MoneyPipe, DateTimePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { style: 'display:contents' },
  styles: `
    .po { display: flex; gap: 8px; margin-top: 8px; flex-wrap: wrap; }
    .po .t-cap { color: inherit; opacity: .9; align-self: center; }
    .att { display: block; max-width: 240px; max-height: 240px; margin-top: 8px; border-radius: var(--radius-md); object-fit: cover; }
    .file { display: inline-block; margin-top: 8px; color: inherit; font-weight: 700; text-decoration: underline; }
    .meta { align-self: flex-start; }
    .meta.me { align-self: flex-end; }
  `,
  template: `
    @let m = message();
    <div class="r-msg" [class.me]="m.mine">
      {{ m.text }}
      @if (m.attachmentUrl; as url) {
        @if (m.attachmentContentType?.startsWith('image/')) {
          <a [href]="url" target="_blank" rel="noopener"><img class="att" [src]="url" [alt]="m.text" loading="lazy" /></a>
        } @else {
          <a class="file" [href]="url" target="_blank" rel="noopener">Otwórz plik</a>
        }
      }
      @if (m.priceOffer; as po) {
        <div class="po">
          <span class="r-status" [class.ok]="po.status === 'ACCEPTED'" [class.bad]="po.status === 'DECLINED'">
            {{ po.status === 'PENDING' ? 'Propozycja ceny' : po.status === 'ACCEPTED' ? 'Zaakceptowano' : 'Odrzucono' }}: {{ po.price | money }}
          </span>
          @if (po.status === 'ACCEPTED' && po.expiresAt) {
            <span class="t-cap">{{ po.used ? 'Cena wykorzystana w zamówieniu' : expired(po.expiresAt) ? 'Cena wygasła' : 'Cena ważna do ' + (po.expiresAt | dateTime) }}</span>
          }
          @if (po.status === 'PENDING' && canRespond() && !m.mine) {
            <button type="button" class="r-btn sm" (click)="accept.emit(po.id)">Zaakceptuj</button>
            <button type="button" class="r-btn sm ghost" (click)="decline.emit(po.id)">Odrzuć</button>
          }
        </div>
      }
    </div>
    <div class="r-time meta" [class.me]="m.mine">{{ m.sentAt | time }}@if (m.mine) { · {{ m.status }} }</div>
  `,
})
export class ChatBubble {
  readonly message = input.required<ChatMessage>();
  /** Sprzedawca może przyjąć / odrzucić propozycję ceny kupującego. */
  readonly canRespond = input(false);
  protected expired(at: string): boolean {
    return new Date(at).getTime() <= Date.now();
  }

  readonly accept = output<string>();
  readonly decline = output<string>();
}
