import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { apiResource } from '../../core/api/api-resource';
import { Apis } from '../../core/api/apis';
import type { AnalyticsRange } from '../../core/api/models';
import { formatNumber } from '../../core/format/format';
import { StateView } from '../../ui/state-view';
import { BarChart } from './bar-chart';
import { RANGES } from './overview.page';

const METRICS = [
  { id: 'views', label: 'Wyświetlenia' }, { id: 'videoViews', label: 'Obejrzenia filmów' }, { id: 'orders', label: 'Zamówienia' }, { id: 'revenue', label: 'Przychód (towary)' },
];

/** Statystyki: analytics /timeseries?metric=&range=, lejek oferty /seller/analytics/offers/{id}, jakość oferty catalog /quality-score. */
@Component({
  selector: 'r-seller-stats-page',
  imports: [FormsModule, StateView, BarChart],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .funnel { display: grid; gap: 8px; margin-top: 12px; }
    .step { display: grid; grid-template-columns: 160px 1fr 80px; gap: 8px; align-items: center; }
    .step i { display: block; height: 14px; border-radius: 7px; background: var(--brand); }
  `,
  template: `
    <div class="page">
      <h1 class="t-h1" style="margin-bottom:12px">Statystyki</h1>
      <div class="row wrap-row" style="gap:8px">
        <div class="r-chips" role="radiogroup" aria-label="Miara">
          @for (m of metrics; track m.id) { <button type="button" class="r-chip" role="radio" [class.on]="metric() === m.id" [attr.aria-checked]="metric() === m.id" (click)="metric.set(m.id)">{{ m.label }}</button> }
        </div>
        <div class="r-chips" role="radiogroup" aria-label="Okres">
          @for (r of ranges; track r.id) { <button type="button" class="r-chip" role="radio" [class.on]="range() === r.id" [attr.aria-checked]="range() === r.id" (click)="range.set(r.id)">{{ r.label }}</button> }
        </div>
      </div>
      <div class="r-card" style="margin-top:12px">
        <h2 class="t-h3">{{ metricLabel() }}</h2>
        <r-state [res]="series"><r-bar-chart [points]="series.value() ?? []" [label]="metricLabel()" /></r-state>
      </div>

      <div class="r-card" style="margin-top:12px">
        <div class="row wrap-row">
          <h2 class="t-h3 grow">Lejek oferty@if (offerTitle(); as t) {: {{ t }}}</h2>
          <label class="r-input" style="min-width:260px"><span class="sr-only">Oferta</span>
            <select [ngModel]="offerId()" (ngModelChange)="offerId.set($event)">
              @for (o of offers.value() ?? []; track o.id) { <option [value]="o.id">{{ o.title }}</option> }
            </select>
          </label>
        </div>
        <r-state [res]="funnel">
          @if (funnel.value(); as f) {
            <div class="funnel" aria-label="Lejek: wyświetlenia → karta → koszyk → zakup">
              @for (s of steps(); track s.label) {
                <div class="step"><span>{{ s.label }}</span><i [style.width.%]="s.pct"></i><b style="text-align:right">{{ s.value }}</b></div>
              }
            </div>
          }
        </r-state>
        @if (quality.value(); as q) {
          <div class="r-card" style="margin-top:12px;background:var(--surface-muted)">
            <b>Jakość oferty: {{ q.level }}</b>
            <ul class="t-cap" style="margin:4px 0 0;padding-left:18px">@for (h of q.hints; track h) { <li>{{ h }}</li> }</ul>
          </div>
        }
      </div>
    </div>
  `,
})
export class SellerStatsPage {
  /** ?oferta=<offerId> z listy ofert lub „Najlepsze oferty”. */
  readonly oferta = input<string | undefined>(undefined);
  private readonly api = inject(Apis);
  protected readonly metrics = METRICS;
  protected readonly ranges = RANGES;
  protected readonly metric = signal('views');
  protected readonly range = signal<AnalyticsRange>('30d');
  protected readonly offerId = signal<string | null>(null);

  protected readonly series = apiResource({ params: () => ({ m: this.metric(), r: this.range() }), stream: ({ params }) => this.api.analytics.getTimeseries(params.m, params.r) });
  protected readonly offers = apiResource({ stream: () => this.api.catalog.listAllMyOffers() });
  protected readonly funnel = apiResource({ params: () => this.offerId() ?? undefined, stream: ({ params }) => this.api.analytics.getOfferStats(params) });
  protected readonly quality = apiResource({ params: () => this.offerId() ?? undefined, stream: ({ params }) => this.api.catalog.getQualityScore(params) });
  protected readonly offerTitle = computed(() => this.offers.value()?.find((o) => o.id === this.offerId())?.title ?? null);
  protected readonly metricLabel = computed(() => METRICS.find((m) => m.id === this.metric())!.label);
  protected readonly steps = computed(() => {
    const f = this.funnel.value();
    if (!f) return [];
    const rows = [
      { label: 'Wyświetlenia', n: f.views }, { label: 'Wejścia na kartę', n: f.detailViews }, { label: 'Dodania do koszyka', n: f.addedToCart }, { label: 'Zakupy', n: f.purchases },
    ];
    // Skala to największy etap, bo etap późniejszy bywa większy od wcześniejszego (np. zakupy z zamówień sprzed zbierania zdarzeń).
    const max = Math.max(1, ...rows.map((r) => r.n));
    return rows.map((s) => ({ label: s.label, value: formatNumber(s.n), pct: Math.min(100, (s.n / max) * 100) }));
  });

  constructor() {
    effect(() => {
      const preset = this.oferta();
      const first = this.offers.value()?.[0]?.id;
      if (!this.offerId()) this.offerId.set(preset ?? first ?? null);
    });
  }
}
