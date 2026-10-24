import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'r-not-found-page',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page narrow" style="padding-top:48px;text-align:center">
      <h1 class="t-display">Nie ma takiej strony</h1>
      <p class="muted" style="margin:8px 0 20px">Link mógł wygasnąć albo oferta została usunięta.</p>
      <a routerLink="/" class="r-btn">Wróć na start</a>
    </div>
  `,
})
export class NotFoundPage {}
