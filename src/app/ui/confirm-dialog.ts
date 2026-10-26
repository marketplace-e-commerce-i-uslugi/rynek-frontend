import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ConfirmService } from '../core/confirm.service';
import { Sheet } from './sheet';

/** Okno potwierdzenia dla `ConfirmService.ask`. Escape, tło i „Zamknij” znaczą rezygnację. */
@Component({
  selector: 'r-confirm',
  imports: [Sheet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (confirm.pending(); as p) {
      <r-sheet [title]="p.title" (closed)="confirm.answer(false)">
        @if (p.message) { <p>{{ p.message }}</p> }
        <div class="row" style="margin-top:16px;gap:8px;justify-content:flex-end">
          <button type="button" class="r-btn ghost" (click)="confirm.answer(false)">{{ p.cancel ?? 'Anuluj' }}</button>
          <button type="button" class="r-btn" [class.danger]="p.danger" (click)="confirm.answer(true)">{{ p.confirm }}</button>
        </div>
      </r-sheet>
    }
  `,
})
export class ConfirmDialog {
  protected readonly confirm = inject(ConfirmService);
}
