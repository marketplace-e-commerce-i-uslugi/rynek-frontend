import { Injectable } from '@angular/core';
import type { Observable } from 'rxjs';
import { ApiClient, enc } from './api-base';
import type { CreateUploadRequest, Id, Media, UploadTicket } from './models';

/** media-service (:8084) — zdjęcia, awatary, banery, załączniki (S3, podpisane URL-e). */
@Injectable({ providedIn: 'root' })
export class MediaApi extends ApiClient {
  createUpload(body: CreateUploadRequest): Observable<UploadTicket> {
    return this.http.post<UploadTicket>(this.url('/media/uploads'), body);
  }

  completeUpload(uploadId: Id): Observable<Media> {
    return this.http.post<Media>(this.url(`/media/uploads/${enc(uploadId)}/complete`), {});
  }

  getMedia(mediaId: Id): Observable<Media> {
    return this.http.get<Media>(this.url(`/media/${enc(mediaId)}`));
  }

  updateMedia(mediaId: Id, altText: string): Observable<Media> {
    return this.http.patch<Media>(this.url(`/media/${enc(mediaId)}`), { altText });
  }

  deleteMedia(mediaId: Id): Observable<void> {
    return this.http.delete<void>(this.url(`/media/${enc(mediaId)}`));
  }
}
