import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { NavigationEnd, NavigationStart, Router, RouterOutlet } from '@angular/router';
import { DataSourceTracker } from './core/data-source';
import { CartStore } from './core/stores/cart.store';
import { SessionCounts } from './core/stores/session-counts';
import { Toasts } from './ui/toasts';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, Toasts],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<router-outlet /><r-toasts />`,
})
export class App {
  constructor() {
    const tracker = inject(DataSourceTracker);
    const counts = inject(SessionCounts);
    const cart = inject(CartStore);
    // Plakietka „Dane przykładowe” dotyczy bieżącego ekranu; liczniki nagłówka odświeżamy po każdej nawigacji.
    inject(Router).events.subscribe((e) => {
      if (e instanceof NavigationStart) tracker.reset();
      if (e instanceof NavigationEnd) {
        counts.refresh();
        cart.refresh();
      }
    });
  }
}
