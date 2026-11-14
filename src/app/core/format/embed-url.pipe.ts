import { inject, Pipe, PipeTransform } from '@angular/core';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';

/** Hosty osadzeń wideo, którym ufamy: TikTok oraz odtwarzacz symulatora z tiktok-integration (ścieżka względna, ta sama domena przez gateway). */
const ALLOWED = [/^https:\/\/www\.tiktok\.com\//, /^https:\/\/(www\.)?tiktok\.com\/embed\//, /^\/api\/v1\/tiktok\/sandbox\/player\/[\w.-]+$/];

/** Zamienia embedUrl z API na bezpieczny URL dla <iframe>; obce hosty są odrzucane (null). */
@Pipe({ name: 'embedUrl' })
export class EmbedUrlPipe implements PipeTransform {
  private readonly sanitizer = inject(DomSanitizer);

  transform(url: string | null | undefined): SafeResourceUrl | null {
    if (!url || !ALLOWED.some((re) => re.test(url))) return null;
    return this.sanitizer.bypassSecurityTrustResourceUrl(url);
  }
}
