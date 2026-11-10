import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { apiResource } from '../../core/api/api-resource';
import { Apis } from '../../core/api/apis';
import type { Cart, CartItem, CartSellerGroup } from '../../core/api/models';
import { MoneyPipe } from '../../core/format/format.pipes';
import { CartStore } from '../../core/stores/cart.store';
import { ConfirmService } from '../../core/confirm.service';
import { ToastService } from '../../core/toast.service';
import { Avatar } from '../../ui/avatar';
import { Icon } from '../../ui/icon';
import { PageHeader } from '../../ui/page-header';
import { StateView } from '../../ui/state-view';
import { Thumb } from '../../ui/thumb';

/**
 * Screen08 Koszyk: pozycje pogrupowane wg sprzedawcy (cart-service), zmiana ilości, dostawa per sprzedawca
 * (shipping /methods + /pickup-points), podsumowanie (cart /checkout/preview). Jedyna akcja accent: „Przejdź do płatności”.
 */
@Component({
  selector: 'r-cart-page',
  imports: [FormsModule, RouterLink, Avatar, Icon, Thumb, PageHeader, StateView, MoneyPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .qty { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-top: 6px; }
    .qty .r-btn.icon { width: 40px; min-height: 40px; }
    .r-opt { min-height: 52px; padding: 6px 12px; margin-top: 8px; }
    .layout { display: grid; gap: 16px; align-items: start; }
    @media (min-width: 900px) { .layout { grid-template-columns: minmax(0, 1fr) 300px; } .sum { position: sticky; top: 80px; } }
  `,
  template: `
    <div class="page medium">
      <r-page-header [title]="'Koszyk (' + (cart.value()?.itemsCount ?? 0) + ')'" />
      <r-state [res]="cart" emptyTitle="Twój koszyk jest pusty" emptyText="Dodaj produkty z karty oferty. Usługi rezerwujesz w kalendarzu." emptyIcon="cart">
        <a empty routerLink="/" class="r-btn" style="margin-top:8px">Przeglądaj oferty</a>
        <div class="layout">
          <div class="col" style="gap:12px">
            @for (g of cart.value()?.groups ?? []; track g.channel.id) {
              <section class="r-card" style="padding:12px" [attr.aria-label]="'Sprzedawca ' + g.channel.name">
                <div class="row"><r-avatar [name]="g.channel.name" size="sm" /><b class="grow">{{ g.channel.name }}</b>@if (g.channel.verified) { <r-icon name="shield" [size]="14" tone="brandc" /> }</div>
                <hr class="hr" />
                @for (i of g.items; track i.id) {
                  <div class="row" style="align-items:flex-start;margin-bottom:10px">
                    <div style="width:84px;flex:none"><r-thumb [tone]="i.tone" [placeholder]="i.placeholder" [src]="i.thumbnailUrl" [alt]="i.title" /></div>
                    <div class="grow">
                      <a class="r-title" [routerLink]="['/oferta', i.offerId]">{{ i.title }}</a>
                      <div class="r-price" style="font-size:16px">{{ i.unitPrice | money }}</div>
                      @if (i.available === false) {
                        <p class="t-cap" style="margin:4px 0 0"><span class="r-status warn">{{ unavailableText(i) }}</span></p>
                      }
                      <div class="qty">
                        <button type="button" class="r-btn icon ghost sm" (click)="qty(i, i.quantity - 1)" [disabled]="i.quantity <= 1" [attr.aria-label]="'Zmniejsz ilość: ' + i.title">−</button>
                        <b aria-live="polite">{{ i.quantity }}</b>
                        <button type="button" class="r-btn icon ghost sm" (click)="qty(i, i.quantity + 1)" [disabled]="atMax(i)" [attr.aria-label]="'Zwiększ ilość: ' + i.title">+</button>
                        <button type="button" class="r-btn ghost sm" style="margin-left:auto" (click)="remove(i)"><r-icon name="trash" [size]="16" />Usuń</button>
                      </div>
                    </div>
                  </div>
                }
                <hr class="hr" />
                <fieldset style="border:0;margin:0;padding:0">
                  <legend class="t-over" style="margin-bottom:6px">Dostawa</legend>
                  @for (m of methods.value() ?? []; track m.id) {
                    <label class="r-opt" [class.on]="selected(g) === m.id">
                      <input type="radio" class="sr-only" [name]="'ship-' + g.channel.id" [checked]="selected(g) === m.id" (change)="ship(g, m.id)" />
                      <span class="r-rd" [class.on]="selected(g) === m.id" aria-hidden="true"></span>
                      <span class="grow"><b>{{ m.name }}</b><span class="t-cap" style="color:var(--ink);display:block">{{ m.eta }} · {{ m.price | money }}</span></span>
                    </label>
                    @if (m.needsPickupPoint && selected(g) === m.id) {
                      <label class="r-input" style="margin-top:8px"><span class="sr-only">Paczkomat</span>
                        <select [ngModel]="g.shipping?.pickupPointId ?? ''" (ngModelChange)="ship(g, m.id, $event)">
                          <option value="">Wybierz paczkomat</option>
                          @for (p of points.value() ?? []; track p.id) { <option [value]="p.id">{{ p.name }} — {{ p.address }} ({{ p.distanceKm.toFixed(1).replace('.', ',') }} km)</option> }
                        </select>
                      </label>
                    }
                  }
                </fieldset>
              </section>
            }
            <button type="button" class="r-btn ghost sm" style="align-self:flex-start" (click)="clear()"><r-icon name="trash" [size]="16" />Opróżnij koszyk</button>
          </div>
          <aside class="r-card sum" aria-label="Podsumowanie">
            <h2 class="t-h3">Podsumowanie</h2>
            @if (preview.value(); as p) {
              <div class="row" style="margin-top:8px"><span class="grow muted">Produkty</span>{{ p.itemsTotal | money }}</div>
              <div class="row"><span class="grow muted">Dostawa</span>{{ p.shippingTotal | money }}</div>
              <hr class="hr" />
              <div class="row"><b class="grow">Razem</b><span class="r-price" style="font-size:22px">{{ p.total | money }}</span></div>
            }
            @if ((cart.value()?.itemsCount ?? 0) > 0) {
              <a class="r-btn accent block" style="margin-top:14px" routerLink="/zamowienie">Przejdź do płatności</a>
            } @else {
              <button type="button" class="r-btn accent block" style="margin-top:14px" disabled>Przejdź do płatności</button>
              <p class="t-cap" style="margin-top:6px">Żadna pozycja nie jest teraz dostępna.</p>
            }
          </aside>
        </div>
      </r-state>
    </div>
  `,
})
export class CartPage {
  private readonly api = inject(Apis);
  private readonly store = inject(CartStore);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmService);

  protected readonly cart = apiResource({ stream: () => this.api.cart.getCart() });
  private readonly offerIds = computed(() => (this.cart.value()?.groups ?? []).flatMap((g) => g.items.map((i) => i.offerId)));
  protected readonly methods = apiResource({ params: () => (this.offerIds().length ? this.offerIds() : undefined), stream: ({ params }) => this.api.shipping.listShippingMethods(params) });
  protected readonly points = apiResource({ params: () => (this.offerIds().length ? 'Warszawa' : undefined), stream: ({ params }) => this.api.shipping.listPickupPoints({ city: params }) });
  protected readonly preview = apiResource({ params: () => this.cart.value(), stream: () => this.api.cart.previewCheckout() });

  protected selected(g: CartSellerGroup): string {
    return g.shipping?.methodId ?? 'inpost';
  }

  protected atMax(i: CartItem): boolean {
    return i.available === false || (i.maxQuantity != null && i.quantity >= i.maxQuantity);
  }

  /** Pozycja zostaje w koszyku, ale nie trafi do zamówienia; podpowiadamy, co z nią zrobić. */
  protected unavailableText(i: CartItem): string {
    if (i.maxQuantity != null && i.maxQuantity > 0 && i.quantity > i.maxQuantity) return `Dostępnych sztuk: ${i.maxQuantity}. Zmniejsz ilość.`;
    return 'Niedostępne. Nie trafi do zamówienia.';
  }

  private apply(cart: Cart): void {
    this.cart.set(cart);
    this.store.set(cart);
  }

  protected qty(item: CartItem, quantity: number): void {
    if (quantity < 1) return;
    this.api.cart.updateItemQuantity(item.id, quantity).subscribe({ next: (c) => this.apply(c), error: (e) => this.toast.error(e) });
  }

  protected remove(item: CartItem): void {
    this.api.cart.removeItem(item.id).subscribe({ next: (c) => (this.apply(c), this.toast.show('Usunięto z koszyka')), error: (e) => this.toast.error(e) });
  }

  protected ship(g: CartSellerGroup, methodId: string, pickupPointId?: string): void {
    this.api.cart.setSellerShipping(g.channel.id, methodId, pickupPointId || null).subscribe({ next: (c) => this.apply(c), error: (e) => this.toast.error(e) });
  }

  protected async clear(): Promise<void> {
    const ok = await this.confirm.ask({ title: 'Opróżnić koszyk?', message: 'Usuniemy wszystkie pozycje od wszystkich sprzedawców.', confirm: 'Opróżnij koszyk', danger: true });
    if (!ok) return;
    this.api.cart.clearCart().subscribe({
      next: () => {
        this.cart.reload();
        this.store.refresh();
      },
      error: (e) => this.toast.error(e),
    });
  }
}
