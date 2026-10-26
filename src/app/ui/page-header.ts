import { Location } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { Router } from '@angular/router';
import { LeaveConfirmation } from '../core/unsaved-changes.guard';
import { Icon } from './icon';

/**
 * Nagłówek podstrony: „Wstecz” + tytuł (wzór z makiet koszyka, czatu i kreatora). „Wstecz” cofa historię, a gdy
 * ekran otwarto bezpośrednio (brak wcześniejszego przejścia w aplikacji), prowadzi do `fallback`.
 */
@Component({
  selector: 'r-page-header',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { style: 'display:block' },
  template: `
    <div class="row" style="padding:2px 0 10px;gap:8px">
      @if (back()) {
        <button type="button" class="r-btn icon ghost sm" (click)="goBack()" aria-label="Wstecz"><r-icon name="back" [size]="20" /></button>
      }
      <h1 class="t-h3 grow" [class.t-h1]="large()">{{ title() }}</h1>
      <ng-content />
    </div>
  `,
})
export class PageHeader {
  readonly title = input.required<string>();
  readonly back = input(true);
  readonly large = input(false);
  readonly fallback = input('/');
  private readonly location = inject(Location);
  private readonly router = inject(Router);
  private readonly leave = inject(LeaveConfirmation);

  protected async goBack(): Promise<void> {
    if (!this.leave.hasHistory) {
      void this.router.navigateByUrl(this.fallback());
      return;
    }
    if (await this.leave.confirm()) this.location.back();
  }
}
