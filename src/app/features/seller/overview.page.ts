import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { apiResource } from '../../core/api/api-resource';
import { Apis } from '../../core/api/apis';
import type { AnalyticsRange, Kpi } from '../../core/api/models';
import { AuthStore } from '../../core/auth/auth.store';
import { formatMoney, formatNumber } from '../../core/format/format';
import { CompactPipe, MoneyPipe } from '../../core/format/format.pipes';
import { Icon } from '../../ui/icon';
import { StatTile } from '../../ui/stat-tile';
import { StateView } from '../../ui/state-view';
import { statusClass } from '../profile/status';
import { BarChart } from './bar-chart';

export const RANGES: { id: AnalyticsRange; label: string; period: string }[] = [
  { id: '30d', label: '30 dni', period: 'vs poprzednie 30 dni' },
  { id: '7d', label: '7 dni', period: 'vs poprzednie 7 dni' },
  { id: 'quarter', label: 'Kwartał', period: 'vs poprzedni kwartał' },
];

/**
 * Screen09 Przegląd: kafle KPI (analytics /overview), wykres (analytics /timeseries), najlepsze oferty (/top-offers),
 * zamówienia do realizacji (order /seller/orders), saldo (payment /seller/balance). Jedyny accent: „Dodaj ofertę”.
 */
@Component({
  selector: 'r-seller-overview-page',
  imports: [RouterLink, Icon, StatTile, StateView, BarChart, MoneyPipe, CompactPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .kpis { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
    @media (min-width: 900px) { .kpis { grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; } }
    .mid { display: grid; gap: 12px; margin-top: 12px; }
    @media (min-width: 900px) { .mid { grid-template-columns: minmax(0, 1fr) 260px; } }
    .orow { display: grid; grid-template-columns: 80px 1fr auto; gap: 8px; align-items: center; min-height: 48px; border-bottom: 1px solid var(--line); }
    @media (min-width: 900px) { .orow { grid-template-columns: 80px 110px 1fr 100px 120px; } }
  `,
  template: `
    <div class="page">
      <div class="row wrap-row" style="margin-bottom:12px">
        <div class="grow" style="flex-basis:280px"><h1 class="t-h1">Dzień dobry, {{ channelName() }}</h1><div class="t-cap">Podsumowanie: {{ rangeLabel() }}</div></div>
        <div class="r-chips" role="radiogroup" aria-label="Okres">
          @for (r of ranges; track r.id) { <button type="button" class="r-chip" role="radio" [class.on]="range() === r.id" [attr.aria-checked]="range() === r.id" (click)="range.set(r.id)">{{ r.label }}</button> }
        </div>
        <a class="r-btn sm accent" routerLink="/sprzedawca/oferta/nowa"><r-icon name="plus" [size]="20" />Dodaj ofertę</a>
      </div>

      @if (!hasChannel()) {
        <div class="r-card" style="text-align:center;padding:32px 16px">
          <h2 class="t-h3">Załóż kanał, żeby zobaczyć statystyki</h2>
          <p class="t-cap" style="margin:6px 0 16px">Statystyki, oferty i zamówienia pojawią się, gdy utworzysz swój kanał.</p>
          <a class="r-btn accent" routerLink="/sprzedawca/kanal">Załóż kanał</a>
        </div>
      } @else {
      <r-state [res]="overview">
        <div class="kpis">
          @for (k of overview.value()?.kpis ?? []; track k.key) {
            <r-stat-tile [label]="k.label" [value]="kpiValue(k)" [change]="k.change" [period]="period()" />
          }
        </div>
      </r-state>

      <div class="mid">
        <div class="r-card">
          <h2 class="t-h3">Wyświetlenia w czasie</h2>
          <r-state [res]="series"><r-bar-chart [points]="series.value() ?? []" label="Wyświetlenia" /></r-state>
        </div>
        <div class="r-card">
          <h2 class="t-h3" style="margin-bottom:6px">Najlepsze oferty</h2>
          <r-state [res]="top">
            @for (t of top.value() ?? []; track t.offerId) {
              <a class="row" style="min-height:40px" [routerLink]="['/sprzedawca/statystyki']" [queryParams]="{ oferta: t.offerId }"><span class="grow">{{ t.title }}</span><b>{{ t.views | compact }}</b></a>
            }
          </r-state>
        </div>
      </div>

      <div class="r-card" style="margin-top:12px;padding:12px 16px">
        <div class="row"><h2 class="t-h3 grow">Nowe zamówienia</h2><a routerLink="/sprzedawca/zamowienia" class="brandc" style="font-weight:700">Wszystkie</a></div>
        <r-state [res]="orders" emptyTitle="Brak zamówień do realizacji" emptyIcon="box">
          @for (o of orders.value()?.items ?? []; track o.id) {
            <div class="orow">
              <b>{{ o.number }}</b>
              <span class="only-web">{{ o.buyerName }}</span>
              <span class="grow">{{ o.lines[0]?.title }}</span>
              <span class="only-web" style="text-align:right">{{ o.total | money }}</span>
              <span style="text-align:right"><span [class]="'r-status ' + cls(o.status)">{{ o.status }}</span></span>
            </div>
          }
        </r-state>
      </div>

      @if (balance.value(); as b) {
        <div class="r-card row wrap-row" style="margin-top:12px">
          <div class="grow"><div class="t-cap">Dostępne do wypłaty</div><div class="r-price" style="font-size:22px">{{ b.available | money }}</div><div class="t-cap">Oczekujące: {{ b.pending | money }}</div></div>
          <a class="r-btn sm secondary" routerLink="/sprzedawca/wyplaty">Wypłaty</a>
        </div>
      }
      }
    </div>
  `,
})
export class SellerOverviewPage {
  private readonly api = inject(Apis);
  private readonly auth = inject(AuthStore);
  protected readonly ranges = RANGES;
  protected readonly range = signal<AnalyticsRange>('30d');
  protected readonly cls = statusClass;

  protected readonly hasChannel = computed(() => !!this.auth.user()?.channelId);
  protected readonly overview = apiResource({ params: () => (this.hasChannel() ? this.range() : undefined), stream: ({ params }) => this.api.analytics.getOverview(params) });
  protected readonly series = apiResource({ params: () => (this.hasChannel() ? this.range() : undefined), stream: ({ params }) => this.api.analytics.getTimeseries('views', params) });
  protected readonly top = apiResource({ params: () => (this.hasChannel() ? this.range() : undefined), stream: ({ params }) => this.api.analytics.getTopOffers(params) });
  protected readonly orders = apiResource({ stream: () => this.api.order.listSellerOrders() });
  protected readonly balance = apiResource({ stream: () => this.api.payment.getBalance() });
  private readonly channel = apiResource({ params: () => this.auth.user()?.channelId ?? undefined, stream: ({ params }) => this.api.channel.getChannel(params) });

  protected readonly channelName = computed(() => this.channel.value()?.name ?? this.auth.user()?.displayName ?? '');
  protected readonly rangeLabel = computed(() => RANGES.find((r) => r.id === this.range())!.label);
  protected readonly period = computed(() => RANGES.find((r) => r.id === this.range())!.period);

  protected kpiValue(k: Kpi): string {
    return k.money ? formatMoney(k.money, { decimals: false }) : formatNumber(k.value);
  }
}
