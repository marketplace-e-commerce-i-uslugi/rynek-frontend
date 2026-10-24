import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ToastService } from '../core/toast.service';
import { Icon } from './icon';

@Component({
  selector: 'r-toasts',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .stack { position: fixed; left: 50%; transform: translateX(-50%); bottom: 88px; z-index: 70; display: grid; gap: 8px; width: min(480px, calc(100vw - 32px)); }
    @media (min-width: 800px) { .stack { bottom: 24px; } }
    .t { display: flex; align-items: center; gap: 10px; padding: 12px 14px; border-radius: var(--radius-md); background: var(--ink); color: var(--surface); box-shadow: var(--shadow-card); font: 600 14px/20px var(--font-sans); }
    .t.error { background: var(--danger); color: #fff; }
    button { margin-left: auto; border: 0; background: none; color: inherit; cursor: pointer; min-width: 32px; min-height: 32px; }
  `,
  template: `
    <div class="stack" role="status" aria-live="polite">
      @for (t of toasts.toasts(); track t.id) {
        <div class="t" [class.error]="t.kind === 'error'">
          <r-icon [name]="t.kind === 'error' ? 'flag' : 'check'" [size]="20" />
          <span>{{ t.text }}</span>
          <button type="button" (click)="toasts.dismiss(t.id)" aria-label="Zamknij komunikat"><r-icon name="close" [size]="16" /></button>
        </div>
      }
    </div>
  `,
})
export class Toasts {
  protected readonly toasts = inject(ToastService);
}
