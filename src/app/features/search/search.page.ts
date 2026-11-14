import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { debounceTime, distinctUntilChanged, of, Subject, switchMap, timer } from 'rxjs';
import { apiResource } from '../../core/api/api-resource';
import { Apis } from '../../core/api/apis';
import type { OfferCard, SearchFilters } from '../../core/api/models';
import { AuthStore } from '../../core/auth/auth.store';
import { CompactPipe, NumberPipe, PluralPipe } from '../../core/format/format.pipes';
import { ToastService } from '../../core/toast.service';
import { Avatar } from '../../ui/avatar';
import { FilterPanel } from '../../ui/filter-panel';
import { Icon } from '../../ui/icon';
import { OfferTile } from '../../ui/offer-tile';
import { Sheet } from '../../ui/sheet';
import { StateView } from '../../ui/state-view';

const SORTS: { value: NonNullable<SearchFilters['sort']>; label: string }[] = [
  { value: 'relevance', label: 'Najtrafniejsze' }, { value: 'newest', label: 'Najnowsze' },
  { value: 'price_asc', label: 'Cena: od najniższej' }, { value: 'price_desc', label: 'Cena: od najwyższej' },
];

/** Czy filtry dają tę samą liczbę wyników: pomija puste pola i sortowanie. */
function sameCount(a: SearchFilters, b: SearchFilters): boolean {
  const key = (f: SearchFilters) => JSON.stringify(Object.entries(f).filter(([k, v]) => k !== 'sort' && v !== undefined && v !== '').sort(([x], [y]) => x.localeCompare(y)));
  return key(a) === key(b);
}

/**
 * Screen03 Wyniki: zapytanie z podpowiedziami (search /suggest), historia (/history), wyniki z filtrami (/search/offers),
 * zastosowane filtry jako chipy (zdejmowane jednym tapem), zapisane wyszukiwania (/saved), kanały (/search/channels).
 * Mobile: filtry w arkuszu dolnym; web: stała kolumna po lewej. Stan filtrów jest w adresie URL.
 */
@Component({
  selector: 'r-search-page',
  imports: [FormsModule, RouterLink, Icon, Avatar, OfferTile, FilterPanel, Sheet, StateView, CompactPipe, NumberPipe, PluralPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .layout { display: grid; gap: 16px; }
    @media (min-width: 900px) { .layout { grid-template-columns: 260px minmax(0, 1fr); } .layout aside { border-right: 1px solid var(--line); padding-right: 16px; } }
    .sugg { list-style: none; margin: 4px 0 0; padding: 4px; border: 1px solid var(--line); border-radius: var(--radius-md); background: var(--surface-raised); position: absolute; top: 100%; left: 0; right: 0; z-index: 45; }
    .sugg button { display: flex; align-items: center; gap: 8px; width: 100%; text-align: left; min-height: 44px; padding: 0 12px; border: 0; background: none; cursor: pointer; color: var(--ink); border-radius: var(--radius-sm); }
    .sugg button:hover { background: var(--surface-muted); }
    .results-grid { display: grid; gap: 16px; }
    @media (min-width: 600px) { .results-grid.grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 20px 16px; } }
    @media (min-width: 1280px) { .results-grid.grid { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
    select.r-chip { appearance: none; }
  `,
  template: `
    <div class="page">
      <form class="row" style="gap:8px;padding:2px 0 10px;position:relative" role="search" (ngSubmit)="submit()">
        <div class="r-search grow" style="color:var(--ink)">
          <r-icon name="search" [size]="20" />
          <label for="q" class="sr-only">Szukaj produktów i usług</label>
          <input id="q" name="q" type="search" autocomplete="off" placeholder="Szukaj produktów i usług" [ngModel]="text()" (ngModelChange)="text.set($event); typed.next($event)" (focus)="focused.set(true)" (blur)="blurLater()" />
          @if (text()) { <button type="button" class="r-btn icon ghost sm" style="width:32px;min-height:32px" (click)="text.set(''); typed.next('')" aria-label="Wyczyść"><r-icon name="close" [size]="16" /></button> }
        </div>
        @if (focused() && (suggestions().length || (!text() && (history.value() ?? []).length))) {
          <ul class="sugg" role="listbox" aria-label="Podpowiedzi">
            @if (text()) {
              @for (s of suggestions(); track s) { <li><button type="button" role="option" (mousedown)="pick(s)"><r-icon name="search" [size]="16" />{{ s }}</button></li> }
            } @else {
              <li class="row" style="padding:4px 12px"><span class="t-over grow">Ostatnio szukane</span><button type="button" class="brandc" style="width:auto;font-weight:700;min-height:32px" (mousedown)="clearHistory()">Wyczyść</button></li>
              @for (h of history.value() ?? []; track h) { <li><button type="button" role="option" (mousedown)="pick(h)"><r-icon name="back" [size]="16" />{{ h }}</button></li> }
            }
          </ul>
        }
      </form>

      @if (channelHits().length) {
        <div class="r-chips" style="margin-bottom:8px" aria-label="Kanały">
          @for (c of channelHits(); track c.id) {
            <a class="r-chip out" [routerLink]="['/kanal', c.handle]"><r-avatar [name]="c.name" size="sm" />{{ c.name }} · {{ c.followersCount | compact }}</a>
          }
        </div>
      }

      <div class="layout">
        <aside class="only-web" aria-label="Filtry">
          <r-filter-panel [filters]="filters()" [categories]="categories.value() ?? []" [facets]="results.value()?.facets ?? {}" [total]="panelTotal()" (changed)="draft.set($event)" (apply)="applyFilters($event)" />
        </aside>
        <section aria-live="polite">
          <div class="row wrap-row" style="gap:8px;margin-bottom:8px">
            <button type="button" class="r-chip out only-mobile" (click)="sheetOpen.set(true)"><r-icon name="filter" [size]="16" />Filtry ({{ activeCount() }})</button>
            <label class="sr-only" for="sort">Sortowanie</label>
            <select id="sort" class="r-chip out" [ngModel]="filters().sort ?? 'relevance'" (ngModelChange)="applyFilters({ ...filters(), sort: $event })">
              @for (s of sorts; track s.value) { <option [value]="s.value">{{ s.label }} ▾</option> }
            </select>
            <button type="button" class="r-chip" [class.sel]="filters().hasVideo" [class.out]="!filters().hasVideo" [attr.aria-pressed]="!!filters().hasVideo" (click)="applyFilters({ ...filters(), hasVideo: filters().hasVideo ? undefined : true })">Tylko z filmem</button>
            <span class="grow"></span>
            <button type="button" class="r-chip out only-web" (click)="view.set(view() === 'grid' ? 'list' : 'grid')">{{ view() === 'grid' ? 'Widok listy' : 'Widok siatki' }}</button>
            @if (auth.isLoggedIn() && filters().q) { <button type="button" class="r-chip out" (click)="saveSearch()"><r-icon name="bell" [size]="16" />Zapisz wyszukiwanie</button> }
          </div>

          @if (chips().length) {
            <div class="r-chips" style="margin-bottom:10px" aria-label="Zastosowane filtry">
              @for (c of chips(); track c.key) {
                <button type="button" class="r-chip sel" (click)="removeFilter(c.key)" [attr.aria-label]="'Usuń filtr: ' + c.label">{{ c.label }} <r-icon name="close" [size]="14" /></button>
              }
            </div>
          }

          <r-state [res]="results" skeleton="list" emptyTitle="Nic nie znaleźliśmy" emptyText="Zmień filtry lub zobacz podobne oferty." emptyIcon="search">
            <div class="t-cap" style="margin-bottom:12px"><b style="color:var(--ink)">{{ results.value()?.total | num }} {{ results.value()?.total | plural: 'wynik' : 'wyniki' : 'wyników' }}</b>@if (filters().q) { dla „{{ filters().q }}” }</div>
            <div class="results-grid" [class.grid]="view() === 'grid'">
              @for (o of shownOffers(); track o.id) {
                <span class="only-mobile"><r-offer-tile [offer]="o" variant="row" /></span>
                <span class="only-web"><r-offer-tile [offer]="o" [variant]="view() === 'grid' ? 'compact' : 'row'" /></span>
              }
            </div>
            @if (nextCursor()) {
              <div style="display:flex;justify-content:center;margin-top:20px">
                <button type="button" class="r-btn" [disabled]="loadingMore()" (click)="loadMore()">{{ loadingMore() ? 'Ładowanie…' : 'Pokaż więcej' }}</button>
              </div>
            }
            @if (moreError()) { <p class="t-cap" style="text-align:center;color:var(--danger, #b3261e)">Nie udało się wczytać kolejnych ofert. Spróbuj ponownie.</p> }
          </r-state>

          @if (auth.isLoggedIn() && (saved.value() ?? []).length) {
            <h2 class="t-h3 section">Zapisane wyszukiwania</h2>
            @for (s of saved.value() ?? []; track s.id) {
              <div class="list-row">
                <r-icon name="bell" [size]="20" tone="brandc" />
                <button type="button" class="grow" style="text-align:left;border:0;background:none;cursor:pointer;color:var(--ink);font-weight:600;min-height:44px" (click)="applyFilters(s.filters)">{{ s.label }}</button>
                <button type="button" class="r-btn icon ghost sm" (click)="deleteSaved(s.id)" [attr.aria-label]="'Usuń zapisane wyszukiwanie ' + s.label"><r-icon name="trash" [size]="16" /></button>
              </div>
            }
          }
        </section>
      </div>
    </div>

    @if (sheetOpen()) {
      <r-sheet title="Filtry" (closed)="sheetOpen.set(false)">
        <r-filter-panel [filters]="filters()" [categories]="categories.value() ?? []" [facets]="results.value()?.facets ?? {}" [total]="panelTotal()" (changed)="draft.set($event)" (apply)="applyFilters($event); sheetOpen.set(false)" />
      </r-sheet>
    }
  `,
})
export class SearchPage {
  // Filtry z adresu URL (withComponentInputBinding).
  readonly q = input<string>();
  readonly category = input<string>();
  readonly type = input<string>();
  readonly priceMin = input<string>();
  readonly priceMax = input<string>();
  readonly city = input<string>();
  readonly radiusKm = input<string>();
  readonly condition = input<string>();
  readonly minRating = input<string>();
  readonly hasVideo = input<string>();
  readonly sort = input<string>();

  protected readonly auth = inject(AuthStore);
  private readonly api = inject(Apis);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  protected readonly sorts = SORTS;
  protected readonly text = signal('');
  protected readonly focused = signal(false);
  protected readonly sheetOpen = signal(false);
  protected readonly view = signal<'grid' | 'list'>('grid');
  protected readonly typed = new Subject<string>();

  protected readonly filters = computed<SearchFilters>(() => {
    const n = (v?: string) => (v === undefined || v === '' ? undefined : Number(v));
    return {
      q: this.q() || undefined, category: this.category() || undefined, type: (this.type() as SearchFilters['type']) || undefined,
      priceMin: n(this.priceMin()), priceMax: n(this.priceMax()), city: this.city() || undefined, radiusKm: n(this.radiusKm()),
      condition: (this.condition() as SearchFilters['condition']) || undefined, minRating: n(this.minRating()),
      hasVideo: this.hasVideo() === 'true' ? true : undefined, sort: (this.sort() as SearchFilters['sort']) || undefined,
    };
  });

  protected readonly results = apiResource({ params: () => this.filters(), stream: ({ params }) => this.api.search.searchOffers(params) });
  /** Kolejne strony wyników (kursor); pierwsza strona jest w `results`, a zmiana filtrów czyści resztę. */
  private readonly extra = signal<{ items: OfferCard[]; nextCursor: string | null } | undefined>(undefined);
  protected readonly loadingMore = signal(false);
  protected readonly moreError = signal(false);
  protected readonly shownOffers = computed(() => {
    const first = this.results.value()?.items ?? [];
    const more = this.extra()?.items ?? [];
    const seen = new Set(first.map((o) => o.id));
    return [...first, ...more.filter((o) => !seen.has(o.id))];
  });
  protected readonly nextCursor = computed(() => (this.extra() ? this.extra()!.nextCursor : (this.results.value()?.nextCursor ?? null)));

  protected loadMore(): void {
    const cursor = this.nextCursor();
    if (!cursor || this.loadingMore()) return;
    const filters = this.filters();
    this.loadingMore.set(true);
    this.moreError.set(false);
    this.api.search.searchOffers({ ...filters, cursor }).subscribe({
      next: (page) => {
        if (this.filters() !== filters) return;
        this.extra.set({ items: [...(this.extra()?.items ?? []), ...page.items], nextCursor: page.nextCursor });
        this.loadingMore.set(false);
      },
      error: () => {
        this.loadingMore.set(false);
        this.moreError.set(true);
      },
    });
  }

  /** Szkic z panelu filtrów przed „Pokaż”: przycisk podaje liczbę wyników dla szkicu, a nie dla zastosowanych filtrów. */
  protected readonly draft = signal<SearchFilters | undefined>(undefined);
  private readonly previewFilters = computed(() => {
    const draft = this.draft();
    return draft && !sameCount(draft, this.filters()) ? draft : undefined;
  });
  private readonly preview = apiResource({
    params: () => this.previewFilters(),
    stream: ({ params }) => timer(250).pipe(switchMap(() => this.api.search.searchOffers(params))),
  });
  protected readonly panelTotal = computed(() => ((this.previewFilters() ? this.preview.value() : this.results.value())?.total ?? null));
  protected readonly categories = apiResource({ stream: () => this.api.catalog.listCategories() });
  protected readonly history = apiResource({ params: () => this.auth.isLoggedIn() || undefined, stream: () => this.api.search.getHistory() });
  protected readonly saved = apiResource({ params: () => this.auth.isLoggedIn() || undefined, stream: () => this.api.search.listSavedSearches() });
  private readonly channelsRes = apiResource({ params: () => this.filters().q, stream: ({ params }) => this.api.search.searchChannels(params) });
  protected readonly channelHits = computed(() => (this.channelsRes.value() ?? []).slice(0, 4));

  protected readonly suggestions = toSignal(
    this.typed.pipe(debounceTime(200), distinctUntilChanged(), switchMap((q) => (q.length >= 2 ? this.api.search.suggest(q) : of([])))),
    { initialValue: [] as string[] },
  );

  protected readonly chips = computed(() => {
    const f = this.filters();
    const cat = this.categories.value()?.flatMap((c) => [c, ...(c.children ?? [])]).find((c) => c.id === f.category);
    const list: { key: keyof SearchFilters; label: string }[] = [];
    if (f.category) list.push({ key: 'category', label: cat?.name ?? f.category });
    if (f.city) list.push({ key: 'city', label: `${f.city}${f.radiusKm ? ` +${f.radiusKm} km` : ''}` });
    if (f.priceMin !== undefined || f.priceMax !== undefined) list.push({ key: 'priceMin', label: `${f.priceMin ?? 0}–${f.priceMax ?? '∞'} zł` });
    if (f.condition) list.push({ key: 'condition', label: f.condition });
    if (f.type) list.push({ key: 'type', label: f.type === 'SERVICE' ? 'Usługi' : 'Produkty' });
    if (f.minRating) list.push({ key: 'minRating', label: `Ocena ${String(f.minRating).replace('.', ',')}+` });
    return list;
  });
  protected readonly activeCount = computed(() => this.chips().length + (this.filters().hasVideo ? 1 : 0));

  constructor() {
    effect(() => this.text.set(this.q() ?? ''));
    effect(() => {
      this.filters();
      this.draft.set(undefined);
      this.extra.set(undefined);
      this.loadingMore.set(false);
      this.moreError.set(false);
    });
  }

  protected submit(): void {
    this.applyFilters({ ...this.filters(), q: this.text().trim() || undefined });
    this.focused.set(false);
  }

  protected pick(q: string): void {
    this.text.set(q);
    this.applyFilters({ ...this.filters(), q });
    this.focused.set(false);
  }

  protected blurLater(): void {
    setTimeout(() => this.focused.set(false), 150);
  }

  protected applyFilters(f: SearchFilters): void {
    const queryParams: Record<string, string | number | boolean | null> = {};
    for (const [k, v] of Object.entries(f)) queryParams[k] = v === undefined || v === '' ? null : (v as string | number | boolean);
    void this.router.navigate(['/szukaj'], { queryParams });
  }

  protected removeFilter(key: keyof SearchFilters): void {
    const next = { ...this.filters(), [key]: undefined };
    if (key === 'priceMin') next.priceMax = undefined;
    if (key === 'city') next.radiusKm = undefined;
    this.applyFilters(next);
  }

  protected clearHistory(): void {
    this.api.search.clearHistory().subscribe({ next: () => this.history.reload(), error: (e) => this.toast.error(e) });
  }

  protected saveSearch(): void {
    const f = this.filters();
    this.api.search.createSavedSearch({ label: this.savedLabel(f), filters: f, notify: true }).subscribe({
      next: () => {
        this.toast.show('Zapisano wyszukiwanie — powiadomimy Cię o nowych ofertach');
        this.saved.reload();
      },
      error: (e) => this.toast.error(e),
    });
  }

  private savedLabel(f: SearchFilters): string {
    const parts = [f.q ?? 'Wyszukiwanie'];
    if (f.priceMin !== undefined || f.priceMax !== undefined) parts.push(`${f.priceMin ?? 0}–${f.priceMax ?? '∞'} zł`);
    if (f.city) parts.push(f.city);
    if (f.condition) parts.push(f.condition);
    return parts.join(', ');
  }

  protected deleteSaved(id: string): void {
    this.api.search.deleteSavedSearch(id).subscribe({ next: () => this.saved.reload(), error: (e) => this.toast.error(e) });
  }
}
