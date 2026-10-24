import { Location } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { Icon } from './icon';

/** Nagłówek podstrony: „Wstecz” + tytuł (wzór z makiet koszyka, czatu i kreatora). */
@Component({
  selector: 'r-page-header',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { style: 'display:block' },
  template: `
    <div class="row" style="padding:2px 0 10px;gap:8px">
      @if (back()) {
        <button type="button" class="r-btn icon ghost sm" (click)="location.back()" aria-label="Wstecz"><r-icon name="back" [size]="20" /></button>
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
  protected readonly location = inject(Location);
}
