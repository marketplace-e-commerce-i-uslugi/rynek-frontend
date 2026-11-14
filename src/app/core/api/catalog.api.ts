import { Injectable } from '@angular/core';
import { EMPTY, expand, reduce, type Observable } from 'rxjs';
import { ApiClient, enc, query } from './api-base';
import type {
  Category, CategoryAttribute, CursorPage, Id, MyOffer, Offer, OfferCard, OfferDraftRequest, OfferMediaRequest,
  OfferStatus, QualityScore, ServiceDetails,
} from './models';

/** catalog-service (:8083) — oferty (produkty i usługi), kategorie. */
@Injectable({ providedIn: 'root' })
export class CatalogApi extends ApiClient {
  listCategories(): Observable<Category[]> {
    return this.http.get<Category[]>(this.url('/categories'));
  }

  getAttributes(categoryId: Id): Observable<CategoryAttribute[]> {
    return this.http.get<CategoryAttribute[]>(this.url(`/categories/${enc(categoryId)}/attributes`));
  }

  createOffer(body: OfferDraftRequest): Observable<Offer> {
    return this.http.post<Offer>(this.url('/offers'), body);
  }

  getOffer(offerId: Id): Observable<Offer> {
    return this.http.get<Offer>(this.url(`/offers/${enc(offerId)}`));
  }

  updateOffer(offerId: Id, body: OfferDraftRequest): Observable<Offer> {
    return this.http.patch<Offer>(this.url(`/offers/${enc(offerId)}`), body);
  }

  setMedia(offerId: Id, body: OfferMediaRequest): Observable<Offer> {
    return this.http.put<Offer>(this.url(`/offers/${enc(offerId)}/media`), body);
  }

  setServiceDetails(offerId: Id, body: ServiceDetails): Observable<Offer> {
    return this.http.put<Offer>(this.url(`/offers/${enc(offerId)}/service-details`), body);
  }

  updateStock(offerId: Id, stock: number): Observable<void> {
    return this.http.patch<void>(this.url(`/offers/${enc(offerId)}/stock`), { stock });
  }

  getQualityScore(offerId: Id): Observable<QualityScore> {
    return this.http.get<QualityScore>(this.url(`/offers/${enc(offerId)}/quality-score`));
  }

  publish(offerId: Id): Observable<Offer> {
    return this.http.post<Offer>(this.url(`/offers/${enc(offerId)}/publish`), null);
  }

  unpublish(offerId: Id): Observable<Offer> {
    return this.http.post<Offer>(this.url(`/offers/${enc(offerId)}/unpublish`), null);
  }

  duplicate(offerId: Id): Observable<Offer> {
    return this.http.post<Offer>(this.url(`/offers/${enc(offerId)}/duplicate`), null);
  }

  deleteOffer(offerId: Id): Observable<void> {
    return this.http.delete<void>(this.url(`/offers/${enc(offerId)}`));
  }

  listMyOffers(status?: OfferStatus, cursor?: string | null): Observable<CursorPage<MyOffer>> {
    return this.http.get<CursorPage<MyOffer>>(this.url('/offers/mine'), { params: query({ status, cursor }) });
  }

  /** Wszystkie oferty sprzedawcy (strony pobierane po kolei) — do list wyboru, np. w statystykach i rezerwacjach. */
  listAllMyOffers(status?: OfferStatus): Observable<MyOffer[]> {
    return this.listMyOffers(status).pipe(
      expand((page) => (page.nextCursor ? this.listMyOffers(status, page.nextCursor) : EMPTY)),
      reduce((all, page) => all.concat(page.items), [] as MyOffer[]),
    );
  }

  listOffers(channelId: Id, sort?: 'newest' | 'popular' | 'cheapest', cursor?: string | null): Observable<CursorPage<OfferCard>> {
    return this.http.get<CursorPage<OfferCard>>(this.url('/offers'), { params: query({ channelId, sort, cursor }) });
  }

  getOffersBatch(ids: Id[]): Observable<OfferCard[]> {
    return this.http.get<OfferCard[]>(this.url('/offers/batch'), { params: query({ ids }) });
  }
}
