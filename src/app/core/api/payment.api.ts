import { Injectable } from '@angular/core';
import type { Observable } from 'rxjs';
import { ApiClient, enc } from './api-base';
import type { Balance, CreatePaymentRequest, Earning, CursorPage, Id, Money, Payment, PaymentMethod, Payout, PayoutAccount } from './models';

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

  /**
   * Zwrot za zamówienie wysłane, zrealizowane albo anulowane (sprzedawca zamówienia albo admin). Bez `amount` wraca cała
   * pozostała kwota. Niewysłane zamówienie się anuluje (`order.changeStatus(…, 'Anulowane')`), wtedy zwrot idzie sam.
   * Idempotency-Key dodaje idempotencyInterceptor.
   */
  refund(paymentId: Id, orderId: Id, amount?: Money, reason?: string): Observable<Payment> {
    return this.http.post<Payment>(this.url(`/payments/${enc(paymentId)}/refund`), { orderId, amount, reason });
  }

  listPayouts(): Observable<CursorPage<Payout>> {
    return this.http.get<CursorPage<Payout>>(this.url('/seller/payouts'));
  }

  /** Przychody z podziałem na kwotę od kupującego, prowizję i kwotę netto. */
  listEarnings(): Observable<CursorPage<Earning>> {
    return this.http.get<CursorPage<Earning>>(this.url('/seller/earnings'));
  }

  getBalance(): Observable<Balance> {
    return this.http.get<Balance>(this.url('/seller/balance'));
  }

  getPayoutAccount(): Observable<PayoutAccount> {
    return this.http.get<PayoutAccount>(this.url('/seller/payout-account'));
  }

  setPayoutAccount(body: PayoutAccount): Observable<PayoutAccount> {
    return this.http.put<PayoutAccount>(this.url('/seller/payout-account'), body);
  }
}
