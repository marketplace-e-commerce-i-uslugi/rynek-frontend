import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RatingPipe } from '../core/format/format.pipes';
import { Icon } from './icon';

/** Gwiazdka + ocena + liczność, np. „★ 4,9 (1,2 tys.)”. Gwiazdka nigdy nie występuje bez liczby. */
@Component({
  selector: 'r-rating',
  imports: [Icon, RatingPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { style: 'display:contents' },
  template: `<span class="sr-only">Ocena </span><r-icon name="star" [size]="14" tone="star" /> {{ rating() | rating }}`,
})
export class Rating {
  readonly rating = input.required<{ average: number; count: number }>();
}
