import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { Video } from '../core/api/models';
import { CompactPipe } from '../core/format/format.pipes';
import { Icon } from './icon';

/** Kafel Shorts 9:16 na półce poziomej: tytuł i liczba wyświetleń na scrim. Tapnięcie otwiera pionowy odtwarzacz. */
@Component({
  selector: 'r-short-tile',
  imports: [RouterLink, Icon, CompactPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { style: 'display:block' },
  template: `
    @let v = video();
    <a [routerLink]="['/shorts']" [queryParams]="{ v: v.id }" [class]="'r-short m' + v.tone" [attr.aria-label]="v.title + ', ' + (v.viewCount | compact) + ' wyświetleń'">
      <span class="ph" aria-hidden="true">{{ v.title }}</span>
      <span class="r-play" aria-hidden="true"><r-icon name="playfill" [size]="16" /></span>
      <span class="cap" aria-hidden="true">{{ v.title }}<span class="v">{{ v.viewCount | compact }}</span></span>
    </a>
  `,
})
export class ShortTile {
  readonly video = input.required<Video>();
}
