import { Injectable } from '@angular/core';
import type { Observable } from 'rxjs';
import { ApiClient, enc } from './api-base';
import type { Balance, CreatePaymentRequest, CursorPage, Id, Money, Payment, PaymentMethod, Payout, PayoutAccount } from './models';

/** payment-service (:8092) — płatności (BLIK, karta, przelew) i wypłaty sprzedawcy. Webhooki dostawcy są poza frontendem. */
@Injectable({ providedIn: 'root' })
export class PaymentApi extends ApiClient {
  listPaymentMethods(): Observable<PaymentMethod[]> {
    return this.http.get<PaymentMethod[]>(this.url('/payments/methods'));
  }

  /** Wymaga nagłówka Idempotency-Key — dodaje go idempotencyInterceptor. */
  createPayment(body: CreatePaymentRequest): Observable<Payment> {
    return this.http.post<Payment>(this.url('/payments'), body);
  }

  confirmBlik(paymentId: Id, code: string): Observable<Payment> {
    return this.http.post<Payment>(this.url(`/payments/${enc(paymentId)}/blik`), { code });
  }

  getPayment(paymentId: Id): Observable<Payment> {
    return this.http.get<Payment>(this.url(`/payments/${enc(paymentId)}`));
  }

  refund(paymentId: Id, amount?: Money): Observable<Payment> {
    return this.http.post<Payment>(this.url(`/payments/${enc(paymentId)}/refund`), { amount });
  }

  listPayouts(): Observable<CursorPage<Payout>> {
    return this.http.get<CursorPage<Payout>>(this.url('/seller/payouts'));
  }

  getBalance(): Observable<Balance> {
    return this.http.get<Balance>(this.url('/seller/balance'));
  }

  setPayoutAccount(body: PayoutAccount): Observable<PayoutAccount> {
    return this.http.put<PayoutAccount>(this.url('/seller/payout-account'), body);
  }
}
