import { computed, inject, Injectable, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, tap } from 'rxjs';
import { EventTracker } from '../analytics/event-tracker';
import { CartApi } from '../api/cart.api';
import type { Cart, Id } from '../api/models';
import { AuthStore } from '../auth/auth.store';
import { ToastService } from '../toast.service';

/** Wspólny stan koszyka (cart-service) — licznik w nagłówku i akcje „Dodaj do koszyka” z wielu ekranów. */
@Injectable({ providedIn: 'root' })
export class CartStore {
  private readonly api = inject(CartApi);
  private readonly auth = inject(AuthStore);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  private readonly tracker = inject(EventTracker);

  readonly cart = signal<Cart | null>(null);
  readonly count = computed(() => this.cart()?.itemsCount ?? 0);

  refresh(): void {
    if (!this.auth.isLoggedIn()) {
      this.cart.set(null);
      return;
    }
    this.api.getCart().subscribe({ next: (c) => this.cart.set(c), error: () => this.cart.set(null) });
  }

  set(cart: Cart): void {
    this.cart.set(cart);
  }

  /** Dodaje do koszyka i pokazuje komunikat; niezalogowanego kieruje do logowania z powrotem na bieżący ekran. */
  add(offerId: Id, quantity = 1): void {
    this.addThen(offerId, quantity)?.subscribe({ next: () => this.toast.show('Dodano do koszyka'), error: (e) => this.toast.error(e) });
  }

  /**
   * Wariant do łańcuchów (np. „Kup teraz” → koszyk → zamówienie); null, gdy trzeba się zalogować. {@code track = false}, gdy akcja ma
   * już własne zdarzenie (BUY_NOW_CLICK), żeby lejek nie liczył jej dwa razy.
   */
  addThen(offerId: Id, quantity = 1, track = true): Observable<Cart> | null {
    if (!this.auth.isLoggedIn()) {
      void this.router.navigate(['/logowanie'], { queryParams: { next: this.router.url } });
      return null;
    }
    return this.api.addItem(offerId, quantity).pipe(
      tap((cart) => {
        this.cart.set(cart);
        if (track) this.tracker.track('ADD_TO_CART', offerId);
      }),
    );
  }
}
