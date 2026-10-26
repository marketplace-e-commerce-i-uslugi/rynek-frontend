import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { ResourceRef } from '@angular/core';
import { describeError } from '../core/http/api-error';
import { Icon, IconName } from './icon';

/**
 * Stany ekranu dla danych z API (apiResource): ładowanie (szkielet), błąd z opisem RFC 7807 i „Spróbuj ponownie”,
 * „Funkcja jeszcze niedostępna” (501 w trybie live) oraz pusty wynik. Treść (ng-content) tylko gdy są dane.
 */
@Component({
  selector: 'r-state',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { style: 'display:block' },
  styles: `
    .box { text-align: center; padding: 32px 16px; display: grid; justify-items: center; gap: 8px; }
    .ico { width: 56px; height: 56px; border-radius: 50%; display: grid; place-items: center; background: var(--surface-muted); }
    .sk-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); gap: 24px 12px; }
    .sk-card { display: grid; gap: 10px; }
    .sk-thumb { aspect-ratio: 16/9; border-radius: var(--radius-lg); }
    .sk-line { height: 14px; }
  `,
  template: `
    @if (res().hasValue() && !isEmpty()) {
      <ng-content />
    } @else if (res().isLoading()) {
      <div aria-busy="true" aria-live="polite">
        <span class="sr-only">Ładowanie…</span>
        @if (skeleton() === 'grid') {
          <div class="sk-grid">
            @for (i of [1, 2, 3, 4, 5, 6]; track i) {
              <div class="sk-card"><div class="skeleton sk-thumb"></div><div class="skeleton sk-line" style="width:80%"></div><div class="skeleton sk-line" style="width:40%"></div></div>
            }
          </div>
        } @else {
          @for (i of [1, 2, 3]; track i) { <div class="skeleton" style="height:56px;margin-bottom:10px"></div> }
        }
      </div>
    } @else if (res().status() === 'error') {
      <div class="box" role="alert">
        <span class="ico"><r-icon [name]="error()?.notImplemented ? 'tool' : 'flag'" /></span>
        <h2 class="t-h3">{{ error()?.status === 404 ? (notFoundTitle() ?? error()?.title) : error()?.title }}</h2>
        <p class="t-cap">{{ error()?.detail }}</p>
        @if (!error()?.notImplemented && error()?.status !== 404) { <button type="button" class="r-btn sm secondary" (click)="res().reload()">Spróbuj ponownie</button> }
      </div>
    } @else if (isEmpty()) {
      <div class="box">
        <span class="ico"><r-icon [name]="emptyIcon()" /></span>
        <h2 class="t-h3">{{ emptyTitle() }}</h2>
        @if (emptyText()) { <p class="t-cap">{{ emptyText() }}</p> }
        <ng-content select="[empty]" />
      </div>
    }
  `,
})
export class StateView {
  readonly res = input.required<ResourceRef<unknown>>();
  readonly skeleton = input<'grid' | 'list'>('list');
  readonly emptyTitle = input('Nic tu jeszcze nie ma');
  /** Tytuł dla 404 (np. „Nie znaleźliśmy tej oferty”); ponowienie nic by nie zmieniło, więc bez przycisku. */
  readonly notFoundTitle = input<string | null>(null);
  readonly emptyText = input<string | null>(null);
  readonly emptyIcon = input<IconName>('box');

  protected readonly error = computed(() => (this.res().status() === 'error' ? describeError(this.res().error()) : null));

  protected readonly isEmpty = computed(() => {
    if (!this.res().hasValue()) return false;
    const v = this.res().value() as unknown;
    if (Array.isArray(v)) return v.length === 0;
    if (v && typeof v === 'object' && 'items' in v && Array.isArray((v as { items: unknown[] }).items)) return (v as { items: unknown[] }).items.length === 0;
    if (v && typeof v === 'object' && 'groups' in v && Array.isArray((v as { groups: unknown[] }).groups)) return (v as { groups: unknown[] }).groups.length === 0;
    return false;
  });
}
