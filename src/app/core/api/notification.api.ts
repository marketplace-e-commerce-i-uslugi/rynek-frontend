import { Injectable } from '@angular/core';
import type { Observable } from 'rxjs';
import { ApiClient, enc, query } from './api-base';
import type { AppNotification, CursorPage, DeviceRegistration, Id, NotificationSettings } from './models';

/** notification-service (:8095) — dzwonek, ustawienia, urządzenia push. */
@Injectable({ providedIn: 'root' })
export class NotificationApi extends ApiClient {
  registerDevice(token: string, platform: DeviceRegistration['platform'] = 'WEB'): Observable<DeviceRegistration> {
    return this.http.post<DeviceRegistration>(this.url('/notifications/devices'), { token, platform });
  }

  unregisterDevice(deviceId: Id): Observable<void> {
    return this.http.delete<void>(this.url(`/notifications/devices/${enc(deviceId)}`));
  }

  listNotifications(cursor?: string | null): Observable<CursorPage<AppNotification>> {
    return this.http.get<CursorPage<AppNotification>>(this.url('/notifications'), { params: query({ cursor }) });
  }

  markAsRead(notificationId: Id): Observable<void> {
    return this.http.post<void>(this.url(`/notifications/${enc(notificationId)}/read`), null);
  }

  markAllAsRead(): Observable<void> {
    return this.http.post<void>(this.url('/notifications/read-all'), null);
  }

  getSettings(): Observable<NotificationSettings> {
    return this.http.get<NotificationSettings>(this.url('/notifications/settings'));
  }

  setSettings(body: NotificationSettings): Observable<NotificationSettings> {
    return this.http.put<NotificationSettings>(this.url('/notifications/settings'), body);
  }
}
