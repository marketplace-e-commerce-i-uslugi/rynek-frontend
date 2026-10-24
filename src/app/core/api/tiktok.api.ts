import { Injectable } from '@angular/core';
import type { Observable } from 'rxjs';
import { ApiClient, enc, query } from './api-base';
import type { CursorPage, ExternalVideo, Id, TiktokConnection, TiktokPost, TiktokPostRequest, Video } from './models';

/**
 * tiktok-integration-service (:8085) — konto TikTok, filmy, publikowanie.
 * GET /tiktok/callback to redirect OAuth obsługiwany przez backend; frontend po powrocie czyta getConnection().
 */
@Injectable({ providedIn: 'root' })
export class TiktokApi extends ApiClient {
  getConnectUrl(): Observable<{ url: string }> {
    return this.http.get<{ url: string }>(this.url('/tiktok/connect/url'));
  }

  getConnection(): Observable<TiktokConnection> {
    return this.http.get<TiktokConnection>(this.url('/tiktok/connection'));
  }

  disconnect(): Observable<void> {
    return this.http.delete<void>(this.url('/tiktok/connection'));
  }

  sync(): Observable<void> {
    return this.http.post<void>(this.url('/tiktok/sync'), null);
  }

  listMyVideos(cursor?: string | null): Observable<CursorPage<ExternalVideo>> {
    return this.http.get<CursorPage<ExternalVideo>>(this.url('/tiktok/me/videos'), { params: query({ cursor }) });
  }

  attachVideoToOffer(externalVideoId: string, offerId: Id): Observable<Video> {
    return this.http.post<Video>(this.url(`/tiktok/me/videos/${enc(externalVideoId)}/attach`), { offerId });
  }

  createPost(body: TiktokPostRequest): Observable<TiktokPost> {
    return this.http.post<TiktokPost>(this.url('/tiktok/posts'), body);
  }

  getPostStatus(publishId: string): Observable<TiktokPost> {
    return this.http.get<TiktokPost>(this.url(`/tiktok/posts/${enc(publishId)}/status`));
  }

  addVideoByLink(link: string, offerId?: Id): Observable<Video> {
    return this.http.post<Video>(this.url('/videos/by-link'), { link, offerId });
  }

  getVideo(videoId: Id): Observable<Video> {
    return this.http.get<Video>(this.url(`/videos/${enc(videoId)}`));
  }

  listShorts(cursor?: string | null): Observable<CursorPage<Video>> {
    return this.http.get<CursorPage<Video>>(this.url('/videos/shorts'), { params: query({ cursor }) });
  }

  /** Film przypisany do oferty (ścieżka pod prefiksem /offers, routowana w gateway do tiktok-integration). */
  getVideoForOffer(offerId: Id): Observable<Video> {
    return this.http.get<Video>(this.url(`/offers/${enc(offerId)}/video`));
  }

  /** Zakładka „Filmy” kanału (ścieżka pod prefiksem /channels, routowana do tiktok-integration). */
  getVideos(channelId: Id, cursor?: string | null): Observable<CursorPage<Video>> {
    return this.http.get<CursorPage<Video>>(this.url(`/channels/${enc(channelId)}/videos`), { params: query({ cursor }) });
  }
}
