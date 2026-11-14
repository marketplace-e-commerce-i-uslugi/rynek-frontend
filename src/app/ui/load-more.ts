import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

/** Przycisk „Pokaż więcej” pod listą ze stronicowaniem kursorem (z komunikatem, gdy doładowanie się nie udało). */
@Component({
  selector: 'r-load-more',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { style: 'display:block' },
  template: `
    @if (visible()) {
      <div style="display:flex;justify-content:center;margin-top:20px">
        <button type="button" class="r-btn" [disabled]="loading()" (click)="more.emit()">{{ loading() ? 'Ładowanie…' : 'Pokaż więcej' }}</button>
      </div>
    }
    @if (failed()) { <p class="t-cap" style="text-align:center;margin-top:8px">Nie udało się wczytać kolejnych ofert. Spróbuj ponownie.</p> }
  `,
})
export class LoadMore {
  readonly visible = input(false);
  readonly loading = input(false);
  readonly failed = input(false);
  readonly more = output<void>();
}
