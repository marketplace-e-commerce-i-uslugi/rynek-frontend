import { ChangeDetectionStrategy, Component, computed, input, model, output, signal } from '@angular/core';
import type { Slot } from '../core/api/models';
import { formatTime } from '../core/format/format';
import { Icon } from './icon';

const MONTHS = ['Styczeń', 'Luty', 'Marzec', 'Kwiecień', 'Maj', 'Czerwiec', 'Lipiec', 'Sierpień', 'Wrzesień', 'Październik', 'Listopad', 'Grudzień'];
const DAY_HEADERS = ['pn', 'wt', 'śr', 'cz', 'pt', 'sb', 'nd'];

const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

/**
 * Kalendarz rezerwacji: miesiąc z tygodniem od poniedziałku, dni wolne z obrysem, zajęte przekreślone,
 * wybrany w brand; pod spodem sloty godzinowe (zajęty: przekreślony, linia przerywana — nie tylko kolor).
 */
@Component({
  selector: 'r-booking-calendar',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { style: 'display:block' },
  styles: `
    .nav { border: 0; background: var(--surface-muted); border-radius: 50%; width: 44px; height: 44px; display: grid; place-items: center; cursor: pointer; color: var(--ink); }
    .nav:disabled { opacity: .45; cursor: default; }
    .slots { display: flex; gap: 8px; flex-wrap: wrap; margin-top: 10px; }
  `,
  template: `
    <div class="row">
      <div class="t-h3 grow" style="font-size:16px">{{ title() }}</div>
      <button type="button" class="nav" (click)="shift(-1)" [disabled]="!canGoBack()" aria-label="Poprzedni miesiąc"><r-icon name="back" [size]="20" /></button>
      <span class="t-cap" aria-live="polite">{{ monthLabel() }}</span>
      <button type="button" class="nav" (click)="shift(1)" aria-label="Następny miesiąc"><r-icon name="chevron" [size]="20" /></button>
    </div>
    <div class="r-cal" role="grid" [attr.aria-label]="'Dni — ' + monthLabel()" style="margin-top:6px">
      @for (h of dayHeaders; track h) { <div class="h" role="columnheader">{{ h }}</div> }
      @for (cell of cells(); track $index) {
        @if (cell) {
          <button type="button" class="d" role="gridcell"
            [class.ok]="cell.free && !cell.selected" [class.x]="!cell.free" [class.on]="cell.selected"
            [disabled]="!cell.free" [attr.aria-pressed]="cell.selected"
            [attr.aria-label]="cell.date.getDate() + ' ' + monthLabel() + (cell.free ? ', wolne terminy' : ', brak terminów')"
            (click)="selectedDay.set(cell.key); selectedSlot.set(null)">{{ cell.date.getDate() }}</button>
        } @else {
          <div aria-hidden="true"></div>
        }
      }
    </div>
    @if (daySlots().length) {
      <div class="slots" role="group" aria-label="Godziny">
        @for (s of daySlots(); track s.start) {
          <button type="button" class="r-slot" [class.on]="selectedSlot() === s.start" [class.x]="!s.free" [disabled]="!s.free"
            [attr.aria-pressed]="selectedSlot() === s.start" (click)="pick(s)">
            {{ label(s) }}@if (!s.free) {<span class="sr-only"> (zajęte)</span>}
          </button>
        }
      </div>
    } @else if (slots().length && !selectedDay()) {
      <p class="t-cap" style="margin-top:8px">Wybierz dzień, aby zobaczyć godziny.</p>
    } @else if (!slots().length) {
      <p class="t-cap" style="margin-top:8px">Brak wolnych terminów w tym miesiącu. Zapytaj o termin w wiadomości.</p>
    }
  `,
})
export class BookingCalendar {
  readonly slots = input<Slot[]>([]);
  readonly title = input('Wybierz termin');
  /** Pierwszy dzień wyświetlanego miesiąca — rodzic dociąga sloty po zmianie (GET /services/{id}/slots). */
  readonly month = model(new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  readonly selectedSlot = model<string | null>(null);
  readonly slotPicked = output<Slot>();

  protected readonly dayHeaders = DAY_HEADERS;
  protected readonly selectedDay = signal<string | null>(null);

  protected readonly monthLabel = computed(() => `${MONTHS[this.month().getMonth()]} ${this.month().getFullYear()}`);
  protected readonly canGoBack = computed(() => {
    const now = new Date();
    return this.month() > new Date(now.getFullYear(), now.getMonth(), 1);
  });

  private readonly byDay = computed(() => {
    const map = new Map<string, Slot[]>();
    for (const s of this.slots()) {
      const key = dayKey(new Date(s.start));
      map.set(key, [...(map.get(key) ?? []), s]);
    }
    return map;
  });

  protected readonly cells = computed(() => {
    const first = this.month();
    const offset = (first.getDay() + 6) % 7;
    const days = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
    const cells: ({ date: Date; key: string; free: boolean; selected: boolean } | null)[] = Array(offset).fill(null);
    for (let d = 1; d <= days; d++) {
      const date = new Date(first.getFullYear(), first.getMonth(), d);
      const key = dayKey(date);
      cells.push({ date, key, free: (this.byDay().get(key) ?? []).some((s) => s.free), selected: this.selectedDay() === key });
    }
    return cells;
  });

  protected readonly daySlots = computed(() => (this.selectedDay() ? this.byDay().get(this.selectedDay()!) ?? [] : []));

  protected shift(delta: number): void {
    const m = this.month();
    this.month.set(new Date(m.getFullYear(), m.getMonth() + delta, 1));
    this.selectedDay.set(null);
    this.selectedSlot.set(null);
  }

  protected pick(slot: Slot): void {
    this.selectedSlot.set(slot.start);
    this.slotPicked.emit(slot);
  }

  protected label(slot: Slot): string {
    return formatTime(slot.start);
  }
}
