import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { DurationPipe } from '../core/format/format.pipes';
import { Icon } from './icon';

/**
 * Miniatura 16:9 (radius-lg): zdjęcie lub kolorowe tło media-1…4 z podpisem, ikona odtwarzania,
 * znacznik stanu w lewym górnym rogu i czas filmu w prawym dolnym. Pasek postępu (accent) dla podglądu.
 */
@Component({
  selector: 'r-thumb',
  imports: [Icon, DurationPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { style: 'display:block' },
  template: `
    <div [class]="'r-thumb m' + tone()" [style.aspect-ratio]="ratio()" [style.border-radius]="radius()">
      @if (src()) {
        <img [src]="src()" [alt]="alt()" loading="lazy" />
      } @else {
        <span class="ph" aria-hidden="true">{{ placeholder() }}</span>
      }
      @if (video()) {
        <span class="r-play"><r-icon name="playfill" [size]="16" /></span>
      }
      @if (badge()) {
        <span class="r-badge tl">{{ badge() }}</span>
      }
      @if (durationSec() !== null && durationSec() !== undefined) {
        <span class="r-badge br"><span class="sr-only">Film, czas trwania </span>{{ durationSec() | duration }}</span>
      } @else if (label()) {
        <span class="r-badge br">{{ label() }}</span>
      }
      @if (progress() !== null) {
        <span class="r-prog" aria-hidden="true"><i [style.width.%]="progress()"></i></span>
      }
    </div>
  `,
})
export class Thumb {
  readonly tone = input<1 | 2 | 3 | 4>(1);
  readonly placeholder = input('');
  readonly src = input<string | null | undefined>(null);
  readonly alt = input('');
  readonly badge = input<string | null | undefined>(null);
  readonly durationSec = input<number | null | undefined>(null);
  readonly label = input<string | null>(null);
  readonly video = input(false);
  readonly progress = input<number | null>(null);
  readonly ratio = input<string | null>(null);
  readonly radius = input<string | null>(null);
}
