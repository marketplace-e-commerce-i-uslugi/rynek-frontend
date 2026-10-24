import { afterNextRender, ChangeDetectionStrategy, Component, ElementRef, inject, input, output } from '@angular/core';
import { Icon } from './icon';

/**
 * Arkusz dolny (mobile, radius-xl u góry) / modal (web). Zamykanie: Escape, klik w tło, przycisk „Zamknij”.
 * Fokus trafia do arkusza po otwarciu; rodzic renderuje go warunkowo (@if).
 */
@Component({
  selector: 'r-sheet',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown.escape)': 'closed.emit()' },
  template: `
    <div class="overlay" (click)="closed.emit()">
      <div class="r-sheet" role="dialog" aria-modal="true" [attr.aria-label]="title()" tabindex="-1" (click)="$event.stopPropagation()">
        <div class="grab only-mobile" aria-hidden="true"></div>
        <div class="row" style="margin-bottom:8px">
          <h2 class="t-h2 grow">{{ title() }}</h2>
          <button type="button" class="r-btn icon ghost sm" (click)="closed.emit()" aria-label="Zamknij"><r-icon name="close" [size]="20" /></button>
        </div>
        <ng-content />
      </div>
    </div>
  `,
})
export class Sheet {
  readonly title = input.required<string>();
  readonly closed = output<void>();

  constructor() {
    const host = inject<ElementRef<HTMLElement>>(ElementRef);
    afterNextRender(() => host.nativeElement.querySelector<HTMLElement>('[role=dialog]')?.focus());
  }
}
