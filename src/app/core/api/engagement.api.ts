import { Injectable } from '@angular/core';
import type { Observable } from 'rxjs';
import { ApiClient, enc, query } from './api-base';
import type { AdminReport, CursorPage, Id, Question, RatingSummary, ReportRequest, ReportStatus, Review, ReviewRequest } from './models';

/**
 * engagement-service (:8088) — pytania, opinie, polubienia, zgłoszenia.
 * Część ścieżek leży pod prefiksami /offers, /channels, /orders, /bookings — gateway kieruje je tu trasami szczegółowymi.
 */
@Injectable({ providedIn: 'root' })
export class EngagementApi extends ApiClient {
  listQuestions(offerId: Id, sort?: 'newest' | 'useful', cursor?: string | null): Observable<CursorPage<Question>> {
    return this.http.get<CursorPage<Question>>(this.url(`/offers/${enc(offerId)}/questions`), { params: query({ sort, cursor }) });
  }

  createQuestion(offerId: Id, text: string): Observable<Question> {
    return this.http.post<Question>(this.url(`/offers/${enc(offerId)}/questions`), { text });
  }

  likeOffer(offerId: Id): Observable<void> {
    return this.http.put<void>(this.url(`/offers/${enc(offerId)}/like`), null);
  }

  unlikeOffer(offerId: Id): Observable<void> {
    return this.http.delete<void>(this.url(`/offers/${enc(offerId)}/like`));
  }

  answerQuestion(questionId: Id, text: string): Observable<Question> {
    return this.http.post<Question>(this.url(`/questions/${enc(questionId)}/answers`), { text });
  }

  updateQuestion(questionId: Id, text: string): Observable<Question> {
    return this.http.patch<Question>(this.url(`/questions/${enc(questionId)}`), { text });
  }

  deleteQuestion(questionId: Id): Observable<void> {
    return this.http.delete<void>(this.url(`/questions/${enc(questionId)}`));
  }

  likeQuestion(questionId: Id): Observable<void> {
    return this.http.put<void>(this.url(`/questions/${enc(questionId)}/like`), null);
  }

  listReviews(channelId: Id, cursor?: string | null): Observable<CursorPage<Review>> {
    return this.http.get<CursorPage<Review>>(this.url(`/channels/${enc(channelId)}/reviews`), { params: query({ cursor }) });
  }

  getRatingSummary(channelId: Id): Observable<RatingSummary> {
    return this.http.get<RatingSummary>(this.url(`/channels/${enc(channelId)}/rating-summary`));
  }

  reviewOrder(orderId: Id, body: ReviewRequest): Observable<Review> {
    return this.http.post<Review>(this.url(`/orders/${enc(orderId)}/review`), body);
  }

  reviewBooking(bookingId: Id, body: ReviewRequest): Observable<Review> {
    return this.http.post<Review>(this.url(`/bookings/${enc(bookingId)}/review`), body);
  }

  replyToReview(reviewId: Id, text: string): Observable<Review> {
    return this.http.post<Review>(this.url(`/reviews/${enc(reviewId)}/reply`), { text });
  }

  createReport(body: ReportRequest): Observable<void> {
    return this.http.post<void>(this.url('/reports'), body);
  }

  /** Kolejka moderatora (admin): otwarte od najstarszego, rozpatrzone od ostatnio zamkniętych. */
  listAdminReports(filters: { status?: ReportStatus | null; type?: ReportRequest['targetType'] | null; cursor?: string | null } = {}): Observable<CursorPage<AdminReport>> {
    return this.http.get<CursorPage<AdminReport>>(this.url('/admin/reports'), { params: query(filters) });
  }

  /** Odrzucenie: treść jest w porządku (zamyka wszystkie otwarte zgłoszenia o niej). */
  rejectReport(reportId: Id, note?: string): Observable<AdminReport> {
    return this.http.post<AdminReport>(this.url(`/admin/reports/${enc(reportId)}/reject`), { note: note || null });
  }

  /** Rozpatrzenie; z `removeContent` usuwa pytanie albo opinię i blokuje ofertę. */
  resolveReport(reportId: Id, body: { note?: string; removeContent: boolean }): Observable<AdminReport> {
    return this.http.post<AdminReport>(this.url(`/admin/reports/${enc(reportId)}/resolve`), { note: body.note || null, removeContent: body.removeContent });
  }

  /** Zdjęcie blokady z oferty: zostaje wstrzymana, sprzedawca publikuje ją sam. */
  unblockOffer(offerId: Id): Observable<void> {
    return this.http.post<void>(this.url(`/admin/offers/${enc(offerId)}/unblock`), null);
  }
}
