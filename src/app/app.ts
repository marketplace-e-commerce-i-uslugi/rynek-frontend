import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { NavigationEnd, NavigationStart, Router, RouterOutlet } from '@angular/router';
import { DataSourceTracker } from './core/data-source';
import { LeaveConfirmation } from './core/unsaved-changes.guard';
import { CartStore } from './core/stores/cart.store';
import { SessionCounts } from './core/stores/session-counts';
import { ConfirmDialog } from './ui/confirm-dialog';
import { Toasts } from './ui/toasts';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, Toasts, ConfirmDialog],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<router-outlet /><r-toasts /><r-confirm />`,
})
export class App {
  constructor() {
    const tracker = inject(DataSourceTracker);
    // Liczy przejścia od startu, żeby „Wstecz” wiedziało, czy jest dokąd wrócić w aplikacji.
    inject(LeaveConfirmation);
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
