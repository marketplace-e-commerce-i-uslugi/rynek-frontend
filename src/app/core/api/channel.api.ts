import { Injectable } from '@angular/core';
import type { Observable } from 'rxjs';
import { ApiClient, enc } from './api-base';
import type {
  BusinessDetails, Channel, ChannelAbout, CreateChannelRequest, FollowedChannel, Id, UpdateChannelRequest,
  VerificationApplication, VerificationStatus,
} from './models';

/** channel-service (:8082) — kanał sprzedawcy i obserwowanie. */
@Injectable({ providedIn: 'root' })
export class ChannelApi extends ApiClient {
  createChannel(body: CreateChannelRequest): Observable<Channel> {
    return this.http.post<Channel>(this.url('/channels'), body);
  }

  getChannel(channelId: Id): Observable<Channel> {
    return this.http.get<Channel>(this.url(`/channels/${enc(channelId)}`));
  }

  getChannelByHandle(handle: string): Observable<Channel> {
    return this.http.get<Channel>(this.url(`/channels/by-handle/${enc(handle)}`));
  }

  updateChannel(channelId: Id, body: UpdateChannelRequest): Observable<Channel> {
    return this.http.patch<Channel>(this.url(`/channels/${enc(channelId)}`), body);
  }

  setAvatar(channelId: Id, mediaId: Id): Observable<Channel> {
    return this.http.put<Channel>(this.url(`/channels/${enc(channelId)}/avatar`), { mediaId });
  }

  setBanner(channelId: Id, mediaId: Id): Observable<Channel> {
    return this.http.put<Channel>(this.url(`/channels/${enc(channelId)}/banner`), { mediaId });
  }

  getAbout(channelId: Id): Observable<ChannelAbout> {
    return this.http.get<ChannelAbout>(this.url(`/channels/${enc(channelId)}/about`));
  }

  setBusinessDetails(channelId: Id, body: BusinessDetails): Observable<BusinessDetails> {
    return this.http.put<BusinessDetails>(this.url(`/channels/${enc(channelId)}/business-details`), body);
  }

  requestVerification(channelId: Id, documentMediaIds: Id[]): Observable<{ status: VerificationStatus }> {
    return this.http.post<{ status: VerificationStatus }>(this.url(`/channels/${enc(channelId)}/verification`), { documentMediaIds });
  }

  /** Panel ADMIN: kanały czekające na decyzję o weryfikacji. */
  listVerificationApplications(): Observable<VerificationApplication[]> {
    return this.http.get<VerificationApplication[]>(this.url('/admin/channel-verifications'));
  }

  approveVerification(channelId: Id): Observable<void> {
    return this.http.post<void>(this.url(`/admin/channel-verifications/${enc(channelId)}/approve`), null);
  }

  rejectVerification(channelId: Id): Observable<void> {
    return this.http.post<void>(this.url(`/admin/channel-verifications/${enc(channelId)}/reject`), null);
  }

  getVerificationStatus(channelId: Id): Observable<{ status: VerificationStatus }> {
    return this.http.get<{ status: VerificationStatus }>(this.url(`/channels/${enc(channelId)}/verification`));
  }

  follow(channelId: Id): Observable<void> {
    return this.http.post<void>(this.url(`/channels/${enc(channelId)}/follow`), null);
  }

  unfollow(channelId: Id): Observable<void> {
    return this.http.delete<void>(this.url(`/channels/${enc(channelId)}/follow`));
  }

  updateFollowNotifications(channelId: Id, notificationsOn: boolean): Observable<void> {
    return this.http.patch<void>(this.url(`/channels/${enc(channelId)}/follow`), { notificationsOn });
  }

  listFollowedChannels(): Observable<FollowedChannel[]> {
    return this.http.get<FollowedChannel[]>(this.url('/users/me/following'));
  }
}
