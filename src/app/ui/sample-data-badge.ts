import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { ApiModeService } from '../core/api-mode';
import { DataSourceTracker, MockReason } from '../core/data-source';
import type { ApiMode } from '../../environments/environment.model';
import { Icon } from './icon';

const REASON: Record<MockReason, string> = {
  'mock-mode': 'tryb przykładowy',
  'not-implemented': 'brak implementacji (501)',
  'service-down': 'serwis niedostępny',
  'sample-id': 'przykładowy identyfikator',
};

/**
 * Plakietka „Dane przykładowe”: pokazuje, ile wywołań na tym ekranie obsłużył mock i których serwisów dotyczą.
 * Zawiera przełącznik trybu danych (auto / tylko przykładowe / tylko prawdziwe API).
 */
@Component({
  selector: 'r-sample-data-badge',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { style: 'position:relative;display:inline-block' },
  styles: `
    .pill { display: inline-flex; align-items: center; gap: 6px; min-height: 36px; padding: 0 12px; border-radius: var(--radius-pill); border: 1.5px dashed var(--line-strong); background: var(--accent-tint); color: var(--ink); font: 700 12px/16px var(--font-sans); cursor: pointer; white-space: nowrap; }
    .pill.live { background: var(--surface-muted); border-style: solid; }
    .lbl-sr { display: none; }
    @media (max-width: 799.98px) { .lbl { display: none; } .lbl-sr { display: inline; } .pill { padding: 0 10px; } }
    .pop { position: absolute; right: 0; top: calc(100% + 8px); z-index: 60; width: min(360px, calc(100vw - 32px)); max-height: 70vh; overflow: auto; }
    ul { list-style: none; margin: 8px 0 0; padding: 0; display: grid; gap: 6px; }
    li { font: 500 12px/16px var(--font-sans); }
    code { font: 600 12px/16px ui-monospace, Consolas, monospace; overflow-wrap: anywhere; }
    .r-seg { margin-top: 8px; }
  `,
  template: `
    @if (tracker.count() > 0 || mode.mode() !== 'auto') {
      <button type="button" class="pill" [class.live]="mode.mode() === 'live'" (click)="open.set(!open())" [attr.aria-expanded]="open()" aria-haspopup="dialog">
        <r-icon name="flag" [size]="14" />
        @if (mode.mode() === 'live') { <span class="lbl">Tylko prawdziwe API</span> } @else { <span class="lbl">Dane przykładowe</span>@if (tracker.count()) { <span class="lbl"> · </span>{{ tracker.count() }} } }
        <span class="sr-only lbl-sr">Dane przykładowe — szczegóły</span>
      </button>
    }
    @if (open()) {
      <div class="r-card pop" role="dialog" aria-label="Źródło danych">
        <div class="row"><b class="grow">Źródło danych</b><button type="button" class="r-btn icon ghost sm" (click)="open.set(false)" aria-label="Zamknij"><r-icon name="close" [size]="16" /></button></div>
        @if (tracker.count()) {
          <p class="t-cap">Te dane na ekranie pochodzą z mocka, bo backend jeszcze ich nie dostarcza. Gdy endpoint zacznie działać, dane przejdą na prawdziwe.</p>
          <ul>
            @for (c of tracker.mocked(); track c.endpoint) {
              <li><code>{{ c.endpoint }}</code><br /><span class="muted">{{ c.service }}-service · {{ reason(c.reason) }}</span></li>
            }
          </ul>
        } @else {
          <p class="t-cap">Na tym ekranie wszystkie dane pochodzą z prawdziwego API.</p>
        }
        @if (mode.switchable) {
          <div class="t-over" style="margin-top:12px">Tryb danych</div>
          <div class="r-seg" role="radiogroup" aria-label="Tryb danych">
            @for (m of modes; track m.value) {
              <button type="button" role="radio" [class.on]="mode.mode() === m.value" [attr.aria-checked]="mode.mode() === m.value" (click)="setMode(m.value)">{{ m.label }}</button>
            }
          </div>
          <p class="t-cap" style="margin-top:6px">{{ hint() }}</p>
        }
      </div>
    }
  `,
})
export class SampleDataBadge {
  protected readonly tracker = inject(DataSourceTracker);
  protected readonly mode = inject(ApiModeService);
  protected readonly open = signal(false);
  protected readonly modes: { value: ApiMode; label: string }[] = [
    { value: 'auto', label: 'Auto' }, { value: 'mock', label: 'Przykładowe' }, { value: 'live', label: 'Prawdziwe' },
  ];

  protected reason(r: MockReason): string {
    return REASON[r];
  }

  protected hint(): string {
    switch (this.mode.mode()) {
      case 'auto': return 'Prawdziwe API, a gdy endpoint zwraca 501 lub serwis nie działa — dane przykładowe.';
      case 'mock': return 'Tylko dane przykładowe, bez wywołań backendu.';
      default: return 'Tylko prawdziwe API — niezaimplementowane funkcje pokażą komunikat „Funkcja jeszcze niedostępna”.';
    }
  }

  protected setMode(mode: ApiMode): void {
    this.mode.set(mode);
    location.reload();
  }
}
