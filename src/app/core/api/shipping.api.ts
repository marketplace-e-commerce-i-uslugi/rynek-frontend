import { HttpResponse } from '@angular/common/http';
import { Injectable } from '@angular/core';
import type { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ApiClient, enc, query } from './api-base';
import type { Id, PickupPoint, Shipment, ShippingMethod, TrackingEvent } from './models';

/** shipping-service (:8094) — metody i koszty dostawy, paczkomaty, przesyłki. Webhooki przewoźników są poza frontendem. */
@Injectable({ providedIn: 'root' })
export class ShippingApi extends ApiClient {
  listShippingMethods(offerIds: Id[], postalCode?: string | null): Observable<ShippingMethod[]> {
    return this.http.get<ShippingMethod[]>(this.url('/shipping/methods'), { params: query({ offerIds, postalCode }) });
  }

  listPickupPoints(params: { lat?: number; lng?: number; city?: string }): Observable<PickupPoint[]> {
    return this.http.get<PickupPoint[]>(this.url('/shipping/pickup-points'), { params: query(params) });
  }

  createShipment(orderId: Id, carrier: string): Observable<Shipment> {
    return this.http.post<Shipment>(this.url('/shipping/shipments'), { orderId, carrier });
  }

  getLabel(shipmentId: Id): Observable<HttpResponse<Blob>> {
    return this.http.get(this.url(`/shipping/shipments/${enc(shipmentId)}/label`), { observe: 'response', responseType: 'blob' });
  }

  getTracking(shipmentId: Id): Observable<TrackingEvent[]> {
    return this.http.get<TrackingEvent[]>(this.url(`/shipping/shipments/${enc(shipmentId)}/tracking`));
  }

  /** Strona symulatora przewoźnika (przesuwa status przesyłki). Tylko poza produkcją, gdzie działa przewoźnik „sandbox”. */
  simulatorUrl(shipmentId: Id): string | null {
    return environment.production ? null : this.url(`/shipping/sandbox/${enc(shipmentId)}`);
  }
}
