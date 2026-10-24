import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { ChangePipe } from '../core/format/format.pipes';

/** Kafel KPI: etykieta, wartość (sformatowana po polsku), zmiana zawsze ze strzałką i znakiem + okres porównania. */
@Component({
  selector: 'r-stat-tile',
  imports: [ChangePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { style: 'display:block' },
  template: `
    <div class="r-stat" [style.padding.px]="compact() ? 12 : null">
      <div class="l">{{ label() }}</div>
      <div class="v" [style.font-size.px]="compact() || value().length > 8 ? 22 : null">{{ value() }}</div>
      <div class="d" [class.up]="change() > 0" [class.down]="change() < 0">
        {{ change() | change }} <span class="muted" style="font-weight:500">{{ period() }}</span>
      </div>
    </div>
  `,
})
export class StatTile {
  readonly label = input.required<string>();
  readonly value = input.required<string>();
  readonly change = input(0);
  readonly period = input('vs poprzedni okres');
  readonly compact = input(false);
}
