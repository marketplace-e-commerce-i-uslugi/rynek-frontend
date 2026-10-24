import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { TimeseriesPoint } from '../../core/api/models';
import { formatNumber } from '../../core/format/format';

/**
 * Wykres słupkowy z makiety panelu (.r-bars): bieżący okres w brand, poprzedni w brand-tint (maks. dwie serie).
 * Dane są też dostępne jako tabela dla czytników ekranu.
 */
@Component({
  selector: 'r-bar-chart',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { style: 'display:block' },
  styles: `
    .r-bars { margin-top: 12px; }
    .legend { display: flex; gap: 16px; margin-top: 8px; font: 600 12px/16px var(--font-sans); color: var(--ink-muted); }
    .legend i { display: inline-block; width: 10px; height: 10px; border-radius: 2px; margin-right: 6px; vertical-align: -1px; }
  `,
  template: `
    <div class="r-bars" aria-hidden="true">
      @for (b of bars(); track $index) { <i [class.dim]="b.dim" [style.height.%]="b.h" [attr.title]="b.title"></i> }
    </div>
    <div class="legend" aria-hidden="true"><span><i style="background:var(--brand-tint)"></i>Poprzedni okres</span><span><i style="background:var(--brand)"></i>Bieżący okres</span></div>
    <table class="sr-only">
      <caption>{{ label() }}</caption>
      <thead><tr><th scope="col">Okres</th><th scope="col">Bieżący</th><th scope="col">Poprzedni</th></tr></thead>
      <tbody>@for (p of points(); track p.label) { <tr><th scope="row">{{ p.label }}</th><td>{{ fmt(p.current) }}</td><td>{{ fmt(p.previous) }}</td></tr> }</tbody>
    </table>
  `,
})
export class BarChart {
  readonly points = input<TimeseriesPoint[]>([]);
  readonly label = input('Wykres');

  /** Jak na makiecie: najpierw słupki poprzedniego okresu, potem bieżącego. */
  protected readonly bars = computed(() => {
    const pts = this.points();
    const max = Math.max(1, ...pts.flatMap((p) => [p.current, p.previous]));
    return [
      ...pts.map((p) => ({ h: (p.previous / max) * 100, dim: true, title: `${p.label} (poprzedni): ${formatNumber(p.previous)}` })),
      ...pts.map((p) => ({ h: (p.current / max) * 100, dim: false, title: `${p.label}: ${formatNumber(p.current)}` })),
    ];
  });

  protected fmt(n: number): string {
    return formatNumber(n);
  }
}
