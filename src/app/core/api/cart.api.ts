import { Injectable } from '@angular/core';
import type { Observable } from 'rxjs';
import { ApiClient, enc } from './api-base';
import type { Cart, CheckoutPreview, Id } from './models';

/** cart-service (:8090) — koszyk pogrupowany wg sprzedawcy. */
@Injectable({ providedIn: 'root' })
export class CartApi extends ApiClient {
  getCart(): Observable<Cart> {
    return this.http.get<Cart>(this.url('/cart'));
  }

  addItem(offerId: Id, quantity = 1): Observable<Cart> {
    return this.http.post<Cart>(this.url('/cart/items'), { offerId, quantity });
  }

  updateItemQuantity(itemId: Id, quantity: number): Observable<Cart> {
    return this.http.patch<Cart>(this.url(`/cart/items/${enc(itemId)}`), { quantity });
  }

  removeItem(itemId: Id): Observable<Cart> {
    return this.http.delete<Cart>(this.url(`/cart/items/${enc(itemId)}`));
  }

  setSellerShipping(channelId: Id, methodId: string, pickupPointId?: string | null): Observable<Cart> {
    return this.http.put<Cart>(this.url(`/cart/sellers/${enc(channelId)}/shipping`), { methodId, pickupPointId });
  }

  previewCheckout(): Observable<CheckoutPreview> {
    return this.http.post<CheckoutPreview>(this.url('/cart/checkout/preview'), {});
  }

  clearCart(): Observable<void> {
    return this.http.delete<void>(this.url('/cart'));
  }
}
