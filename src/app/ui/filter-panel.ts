import { ChangeDetectionStrategy, Component, effect, inject, input, output, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { debounceTime, distinctUntilChanged, of, Subject, switchMap } from 'rxjs';
import { Apis } from '../core/api/apis';
import type { Category, FacetValue, OfferCondition, OfferType, SearchFilters } from '../core/api/models';
import { NumberPipe, PluralPipe } from '../core/format/format.pipes';
import { Icon } from './icon';

const CONDITIONS: OfferCondition[] = ['Nowy', 'Używany', 'Poleasingowy', 'Uszkodzony'];

/**
 * Panel filtrów: Kategoria, Cena, Lokalizacja z promieniem, Stan, Ocena sprzedawcy, Typ oferty, „Tylko z filmem”.
 * Web: kolumna po lewej wyników; mobile: zawartość arkusza dolnego. Przycisk zawsze mówi „Pokaż N wyników”.
 */
@Component({
  selector: 'r-filter-panel',
  imports: [FormsModule, Icon, NumberPipe, PluralPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { style: 'display:block' },
  styles: `
    .t-over { margin: 16px 0 6px; }
    fieldset { border: 0; margin: 0; padding: 0; }
    legend { padding: 0; }
    .clear { border: 0; background: none; color: var(--brand); font-weight: 700; cursor: pointer; min-height: 44px; }
    .r-input { min-width: 0; }
    .r-input input, .r-input select { min-width: 0; width: 100%; }
    .r-input.grow { flex: 1 1 0; }
    .cnt { margin-left: auto; color: var(--ink-muted); font-size: 13px; }
  `,
  template: `
    <div class="row" style="justify-content:space-between">
      <h2 class="t-h2">Filtry</h2>
      <button type="button" class="clear" (click)="clear()">Wyczyść</button>
    </div>

    @if (categories().length) {
      <label class="t-over" for="f-cat" style="display:block">Kategoria</label>
      <div class="r-input">
        <select id="f-cat" [ngModel]="draft().category ?? ''" (ngModelChange)="patch({ category: $event || undefined })">
          <option value="">Wszystkie kategorie</option>
          @for (c of categories(); track c.id) {
            <option [value]="c.id">{{ c.name }}</option>
            @for (s of c.children ?? []; track s.id) { <option [value]="s.id">{{ c.name }} › {{ s.name }}</option> }
          }
        </select>
      </div>
    }

    <fieldset>
      <legend class="t-over">Cena</legend>
      <div class="row">
        <label class="r-input grow"><span class="sr-only">Cena od (zł)</span><input type="number" inputmode="numeric" min="0" placeholder="od" [ngModel]="draft().priceMin" (ngModelChange)="patch({ priceMin: num($event) })" /> zł</label>
        <span aria-hidden="true">–</span>
        <label class="r-input grow"><span class="sr-only">Cena do (zł)</span><input type="number" inputmode="numeric" min="0" placeholder="do" [ngModel]="draft().priceMax" (ngModelChange)="patch({ priceMax: num($event) })" /> zł</label>
      </div>
    </fieldset>

    <fieldset>
      <legend class="t-over">Lokalizacja</legend>
      <div class="row" style="flex-wrap:wrap">
        <label class="r-input grow" style="flex:1 1 160px;min-width:160px"><r-icon name="pin" [size]="20" /><span class="sr-only">Miejscowość</span><input placeholder="Miejscowość" autocomplete="off" [attr.list]="cityListId" [ngModel]="draft().city ?? ''" (ngModelChange)="patch({ city: $event || undefined }); cityQuery.next($event ?? '')" />
          <datalist [id]="cityListId">@for (l of cityHits(); track l.city) { <option [value]="l.city">{{ l.region }}</option> }</datalist></label>
        <label class="r-input" style="width:120px;flex:none"><span class="sr-only">Promień</span>
          <select [ngModel]="draft().radiusKm ?? ''" (ngModelChange)="patch({ radiusKm: num($event) })">
            <option value="">+0 km</option><option [ngValue]="10">+10 km</option><option [ngValue]="30">+30 km</option><option [ngValue]="50">+50 km</option><option [ngValue]="100">+100 km</option>
          </select>
        </label>
      </div>
    </fieldset>

    <fieldset>
      <legend class="t-over">Typ oferty</legend>
      <div class="row wrap-row">
        @for (t of types; track t.value) {
          <button type="button" class="r-chip" [class.sel]="draft().type === t.value" [class.out]="draft().type !== t.value" [attr.aria-pressed]="draft().type === t.value"
            (click)="patch({ type: draft().type === t.value ? undefined : t.value })">
            @if (draft().type === t.value) { <r-icon name="check" [size]="16" /> }{{ t.label }}
          </button>
        }
      </div>
    </fieldset>

    <fieldset>
      <legend class="t-over">Stan</legend>
      @for (c of conditions; track c) {
        <label class="r-check-row">
          <input type="radio" class="sr-only" name="f-cond" [checked]="draft().condition === c" (change)="patch({ condition: c })" />
          <span class="r-rd" [class.on]="draft().condition === c" aria-hidden="true"></span>{{ c }}
          @if (facet('condition', c); as n) { <span class="cnt">{{ n }}</span> }
        </label>
      }
      @if (draft().condition) {
        <button type="button" class="clear" (click)="patch({ condition: undefined })">Dowolny stan</button>
      }
    </fieldset>

    <fieldset>
      <legend class="t-over">Ocena sprzedawcy</legend>
      @for (r of ratings; track r) {
        <label class="r-check-row">
          <input type="radio" class="sr-only" name="f-rating" [checked]="draft().minRating === r" (change)="patch({ minRating: r })" />
          <span class="r-rd" [class.on]="draft().minRating === r" aria-hidden="true"></span>{{ r.toFixed(1).replace('.', ',') }} i więcej
        </label>
      }
    </fieldset>

    <div class="row" style="min-height:52px;margin-top:8px">
      <span class="grow" id="f-video"><b>Tylko z filmem</b></span>
      <button type="button" class="r-sw" role="switch" aria-labelledby="f-video" [class.on]="!!draft().hasVideo" [attr.aria-checked]="!!draft().hasVideo"
        (click)="patch({ hasVideo: draft().hasVideo ? undefined : true })"></button>
    </div>

    <button type="button" class="r-btn block" style="margin-top:12px" (click)="apply.emit(draft())">
      @if (total() != null) { Pokaż {{ total() | num }} {{ total() | plural: 'wynik' : 'wyniki' : 'wyników' }} } @else { Pokaż wyniki }
    </button>
  `,
})
export class FilterPanel {
  readonly filters = input<SearchFilters>({});
  readonly categories = input<Category[]>([]);
  readonly facets = input<Record<string, FacetValue[]>>({});
  readonly total = input<number | null>(null);
  /** Każda zmiana szkicu — rodzic może przeliczyć licznik „Pokaż N wyników” na żywo. */
  readonly changed = output<SearchFilters>();
  readonly apply = output<SearchFilters>();

  protected readonly conditions = CONDITIONS;
  protected readonly ratings = [4.5, 4.0];
  protected readonly types: { value: OfferType; label: string }[] = [{ value: 'PRODUCT', label: 'Produkt' }, { value: 'SERVICE', label: 'Usługa' }];
  protected readonly draft = signal<SearchFilters>({});
  private static nextId = 0;
  private readonly api = inject(Apis);
  protected readonly cityListId = `f-cities-${FilterPanel.nextId++}`;
  protected readonly cityQuery = new Subject<string>();
  protected readonly cityHits = toSignal(
    this.cityQuery.pipe(debounceTime(200), distinctUntilChanged(), switchMap((q) => (q.trim().length >= 2 ? this.api.search.searchLocations(q.trim()) : of([])))),
    { initialValue: [] },
  );

  constructor() {
    effect(() => this.draft.set({ ...this.filters() }));
  }

  protected patch(change: Partial<SearchFilters>): void {
    this.draft.update((d) => ({ ...d, ...change }));
    this.changed.emit(this.draft());
  }

  protected clear(): void {
    this.draft.set({ q: this.filters().q });
    this.changed.emit(this.draft());
  }

  protected num(value: unknown): number | undefined {
    const n = Number(value);
    return value === '' || value === null || Number.isNaN(n) ? undefined : n;
  }

  protected facet(key: string, value: string): number | null {
    return this.facets()[key]?.find((f) => f.value === value)?.count ?? null;
  }
}
