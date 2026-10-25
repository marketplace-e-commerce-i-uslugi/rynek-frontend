import { Injectable } from '@angular/core';
import { type Observable, switchMap } from 'rxjs';
import { ApiClient, enc } from './api-base';
import type { CreateUploadRequest, Id, Media, MediaPurpose, UploadTicket } from './models';

/** media-service (:8084) — zdjęcia, awatary, banery, załączniki (S3, podpisane URL-e). */
@Injectable({ providedIn: 'root' })
export class MediaApi extends ApiClient {
  createUpload(body: CreateUploadRequest): Observable<UploadTicket> {
    return this.http.post<UploadTicket>(this.url('/media/uploads'), body);
  }

  /**
   * Cała wysyłka: deklaracja, PUT pliku prosto do magazynu pod podpisany URL i potwierdzenie. PUT idzie przez fetch,
   * a nie HttpClient, bo interceptor dołożyłby nagłówek Authorization, którego podpis S3 nie obejmuje. Jeśli PUT
   * się nie uda, potwierdzenie zwróci 409 z komunikatem dla użytkownika. Mock zwraca pusty URL, więc PUT jest pomijany.
   */
  upload(file: File, purpose: MediaPurpose): Observable<Media> {
    return this.createUpload({ purpose, fileName: file.name, contentType: file.type, sizeBytes: file.size }).pipe(
      switchMap((ticket) => (ticket.uploadUrl ? fetch(ticket.uploadUrl, { method: 'PUT', headers: { 'Content-Type': file.type }, body: file }).then(() => ticket, () => ticket) : Promise.resolve(ticket))),
      switchMap((ticket) => this.completeUpload(ticket.uploadId)),
    );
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
