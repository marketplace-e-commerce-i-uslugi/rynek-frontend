import { Injectable } from '@angular/core';
import type { Observable } from 'rxjs';
import { ApiClient, enc, query } from './api-base';
import type { CreateOrderRequest, CursorPage, Id, Order, OrderStatus, OrderTimelineEntry } from './models';

/** order-service (:8091) — zamówienia kupującego i sprzedawcy. */
@Injectable({ providedIn: 'root' })
export class OrderApi extends ApiClient {
  /** Wymaga nagłówka Idempotency-Key — dodaje go idempotencyInterceptor. */
  createOrder(body: CreateOrderRequest): Observable<Order[]> {
    return this.http.post<Order[]>(this.url('/orders'), body);
  }

  listMyOrders(status?: OrderStatus | null, cursor?: string | null): Observable<CursorPage<Order>> {
    return this.http.get<CursorPage<Order>>(this.url('/orders/mine'), { params: query({ status, cursor }) });
  }

  getOrder(orderId: Id): Observable<Order> {
    return this.http.get<Order>(this.url(`/orders/${enc(orderId)}`));
  }

  getTimeline(orderId: Id): Observable<OrderTimelineEntry[]> {
    return this.http.get<OrderTimelineEntry[]>(this.url(`/orders/${enc(orderId)}/timeline`));
  }

  cancelOrder(orderId: Id, reason?: string): Observable<Order> {
    return this.http.post<Order>(this.url(`/orders/${enc(orderId)}/cancel`), { reason });
  }

  /** Zwrot zamówienia zrealizowanego, najwyżej 14 dni od doręczenia. Odpowiedź: zamówienie z `returnRequest`. */
  requestReturn(orderId: Id, reason: string): Observable<Order> {
    return this.http.post<Order>(this.url(`/orders/${enc(orderId)}/returns`), { reason });
  }

  /** Sprzedawca odrzuca zgłoszony zwrot z uzasadnieniem. Przyjęcie zwrotu to `payment.refund`. */
  rejectReturn(orderId: Id, reason: string): Observable<Order> {
    return this.http.post<Order>(this.url(`/seller/orders/${enc(orderId)}/returns/reject`), { reason });
  }

  listSellerOrders(status?: OrderStatus | null, cursor?: string | null): Observable<CursorPage<Order>> {
    return this.http.get<CursorPage<Order>>(this.url('/seller/orders'), { params: query({ status, cursor }) });
  }

  markShipped(orderId: Id, trackingNumber: string): Observable<Order> {
    return this.http.post<Order>(this.url(`/seller/orders/${enc(orderId)}/ship`), { trackingNumber });
  }

  changeStatus(orderId: Id, status: OrderStatus): Observable<Order> {
    return this.http.post<Order>(this.url(`/seller/orders/${enc(orderId)}/status`), { status });
  }
}
