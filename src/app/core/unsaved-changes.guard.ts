import { inject, Injectable } from '@angular/core';
import { type CanDeactivateFn, NavigationCancel, NavigationEnd, NavigationError, Router } from '@angular/router';

/** Ekran z formularzem, który przed wyjściem pyta o niezapisane zmiany. */
export interface LeaveGuarded {
  canLeave(): boolean | Promise<boolean>;
}

/**
 * Pytanie o niezapisane zmiany przed wyjściem. „Wstecz” w nagłówku pyta, zanim cofnie historię: przy
 * `history.back()` przeglądarka zmienia adres jeszcze przed strażnikiem trasy, więc pytanie musi być wcześniej.
 * Zgoda wystarcza na najbliższe przejście (także do innego dokumentu, wtedy bez pytania przeglądarki).
 */
@Injectable({ providedIn: 'root' })
export class LeaveConfirmation {
  private screen: LeaveGuarded | null = null;
  private navigations = 0;
  /** Użytkownik już zgodził się wyjść; strażnik i `beforeunload` nie pytają drugi raz. */
  approved = false;

  constructor() {
    inject(Router).events.subscribe((e) => {
      if (e instanceof NavigationEnd) this.navigations++;
      if (e instanceof NavigationEnd || e instanceof NavigationCancel || e instanceof NavigationError) this.approved = false;
    });
  }

  /** Czy przed bieżącym ekranem było przejście w tej aplikacji (inaczej „Wstecz” wyszłoby z niej albo nic nie zrobiło). */
  get hasHistory(): boolean {
    return this.navigations > 1;
  }

  register(screen: LeaveGuarded): void {
    this.screen = screen;
  }

  unregister(screen: LeaveGuarded): void {
    if (this.screen === screen) this.screen = null;
    this.approved = false;
  }

  async confirm(): Promise<boolean> {
    this.approved = !this.screen || (await this.screen.canLeave());
    return this.approved;
  }

  check(screen: LeaveGuarded): boolean | Promise<boolean> {
    return this.approved || screen.canLeave();
  }
}

export const unsavedChangesGuard: CanDeactivateFn<LeaveGuarded> = (screen) => inject(LeaveConfirmation).check(screen);
