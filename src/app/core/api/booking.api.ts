import { HttpResponse } from '@angular/common/http';
import { Injectable } from '@angular/core';
import type { Observable } from 'rxjs';
import { ApiClient, enc, query } from './api-base';
import type { Availability, Booking, BookingStatus, CreateBookingRequest, CursorPage, Id, IsoDateTime, Slot } from './models';

/** booking-service (:8093) — dostępność usługodawcy, sloty i rezerwacje. */
@Injectable({ providedIn: 'root' })
export class BookingApi extends ApiClient {
  getAvailability(offerId: Id): Observable<Availability> {
    return this.http.get<Availability>(this.url(`/services/${enc(offerId)}/availability`));
  }

  setAvailability(offerId: Id, body: Availability): Observable<Availability> {
    return this.http.put<Availability>(this.url(`/services/${enc(offerId)}/availability`), body);
  }

  listFreeSlots(offerId: Id, from: string, to: string): Observable<Slot[]> {
    return this.http.get<Slot[]>(this.url(`/services/${enc(offerId)}/slots`), { params: query({ from, to }) });
  }

  getNextSlot(offerId: Id): Observable<{ start: IsoDateTime | null }> {
    return this.http.get<{ start: IsoDateTime | null }>(this.url(`/services/${enc(offerId)}/next-slot`));
  }

  /** Wymaga nagłówka Idempotency-Key — dodaje go idempotencyInterceptor. */
  createBooking(body: CreateBookingRequest): Observable<Booking> {
    return this.http.post<Booking>(this.url('/bookings'), body);
  }

  listMyBookings(status?: BookingStatus | null): Observable<CursorPage<Booking>> {
    return this.http.get<CursorPage<Booking>>(this.url('/bookings/mine'), { params: query({ status }) });
  }

  getBooking(bookingId: Id): Observable<Booking> {
    return this.http.get<Booking>(this.url(`/bookings/${enc(bookingId)}`));
  }

  cancelBooking(bookingId: Id, reason?: string): Observable<Booking> {
    return this.http.post<Booking>(this.url(`/bookings/${enc(bookingId)}/cancel`), { reason });
  }

  /** Klient przyjmuje termin zaproponowany przez usługodawcę („Inny termin” → „Potwierdzona”). */
  acceptProposal(bookingId: Id): Observable<Booking> {
    return this.http.post<Booking>(this.url(`/bookings/${enc(bookingId)}/accept-proposal`), null);
  }

  getCalendarEvent(bookingId: Id): Observable<HttpResponse<Blob>> {
    return this.http.get(this.url(`/bookings/${enc(bookingId)}/calendar.ics`), { observe: 'response', responseType: 'blob' });
  }

  listSellerBookings(status?: BookingStatus | null, from?: string | null): Observable<CursorPage<Booking>> {
    return this.http.get<CursorPage<Booking>>(this.url('/seller/bookings'), { params: query({ status, from }) });
  }

  accept(bookingId: Id): Observable<Booking> {
    return this.http.post<Booking>(this.url(`/seller/bookings/${enc(bookingId)}/accept`), null);
  }

  decline(bookingId: Id): Observable<Booking> {
    return this.http.post<Booking>(this.url(`/seller/bookings/${enc(bookingId)}/decline`), null);
  }

  proposeTime(bookingId: Id, start: IsoDateTime): Observable<Booking> {
    return this.http.post<Booking>(this.url(`/seller/bookings/${enc(bookingId)}/propose-time`), { start });
  }

  complete(bookingId: Id): Observable<Booking> {
    return this.http.post<Booking>(this.url(`/seller/bookings/${enc(bookingId)}/complete`), null);
  }
}
