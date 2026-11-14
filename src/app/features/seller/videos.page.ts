import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { apiResource } from '../../core/api/api-resource';
import { Apis } from '../../core/api/apis';
import type { TiktokPost } from '../../core/api/models';
import { AuthStore } from '../../core/auth/auth.store';
import { CompactPipe, DateTimePipe } from '../../core/format/format.pipes';
import { ToastService } from '../../core/toast.service';
import { Icon } from '../../ui/icon';
import { StateView } from '../../ui/state-view';
import { Thumb } from '../../ui/thumb';

/**
 * Filmy i TikTok (tiktok-integration): status połączenia (/tiktok/connection), łączenie (/connect/url → OAuth → /callback),
 * rozłączanie, synchronizacja (/sync), filmy konta (/me/videos), filmy kanału (/channels/{id}/videos),
 * publikacja na TikTok (/tiktok/posts + /status). Ograniczenia z §0: bez audytu posty są prywatne.
 */
@Component({
  selector: 'r-seller-videos-page',
  imports: [FormsModule, Icon, Thumb, StateView, CompactPipe, DateTimePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
    @media (min-width: 900px) { .grid { grid-template-columns: repeat(4, minmax(0, 1fr)); } }
  `,
  template: `
    <div class="page">
      <h1 class="t-h1" style="margin-bottom:12px">Filmy</h1>
      <section class="r-card">
        <r-state [res]="connection">
          @if (connection.value(); as c) {
            <div class="row wrap-row">
              <r-icon name="video" />
              <div class="grow">
                <b>TikTok: {{ c.connected ? 'połączono' : 'nie połączono' }}</b>
                @if (c.connected) { <div class="t-cap">{{ c.displayName }} · zakres: {{ c.scopes.join(', ') }}@if (c.lastSyncAt) { · synchronizacja {{ c.lastSyncAt | dateTime }} }</div> }
                @else { <div class="t-cap">Połącz konto, aby wybierać filmy do ofert. Rynek pokazuje tylko Twoje publiczne filmy.</div> }
              </div>
              @if (c.connected) {
                <button type="button" class="r-btn sm secondary" (click)="sync()">Synchronizuj</button>
                <button type="button" class="r-btn sm ghost" (click)="disconnect()">Rozłącz</button>
              } @else {
                <button type="button" class="r-btn sm" (click)="connect()">Połącz konto TikTok</button>
              }
            </div>
          }
        </r-state>
      </section>

      @if (connection.value()?.connected) {
        <h2 class="t-h3 section">Filmy z konta TikTok</h2>
        <r-state [res]="tiktokVideos" emptyTitle="Brak filmów na koncie" emptyIcon="video">
          <div class="grid" style="margin-top:8px">
            @for (v of tiktokVideos.value()?.items ?? []; track v.externalVideoId) {
              <div class="col" style="gap:6px">
                <r-thumb [tone]="2" [placeholder]="v.title" [video]="true" [durationSec]="v.durationSec" [ratio]="v.vertical ? '9/16' : null" />
                <b style="font-size:14px">{{ v.title }}</b><span class="r-meta">{{ v.viewCount | compact }} wyświetleń · {{ v.vertical ? 'Short' : 'Film' }}</span>
              </div>
            }
          </div>
        </r-state>
      }

      <h2 class="t-h3 section">Filmy na kanale</h2>
      <r-state [res]="channelVideos" emptyTitle="Brak filmów na kanale" emptyText="Dodaj film w kreatorze oferty." emptyIcon="video">
        <div class="grid" style="margin-top:8px">
          @for (v of channelVideos.value()?.items ?? []; track v.id) {
            <div class="col" style="gap:6px">
              <r-thumb [tone]="v.tone" [placeholder]="v.title" [video]="true" [durationSec]="v.durationSec" [ratio]="v.vertical ? '9/16' : null" />
              <b style="font-size:14px">{{ v.title }}</b>
              <span class="r-meta">{{ v.viewCount | compact }} wyświetleń · {{ v.captions ? 'Napisy' : 'Bez napisów' }}</span>
              @if (v.offerId) { <button type="button" class="r-btn sm ghost" (click)="publish(v.offerId, v.title)">Opublikuj na TikTok</button> }
            </div>
          }
        </div>
      </r-state>

      @if (post(); as p) {
        <div class="r-card" role="status" style="margin-top:12px">
          <b>Publikacja na TikTok: {{ postLabel() }}</b>
          <p class="t-cap">Dopóki aplikacja nie przejdzie audytu TikToka, posty są widoczne tylko jako prywatne.</p>
          <button type="button" class="r-btn sm ghost" style="margin-top:6px" (click)="refreshPost(p.publishId)">Sprawdź status</button>
        </div>
      }
    </div>
  `,
})
export class SellerVideosPage {
  /** ?tiktok=connected|denied|error — wynik zgody na stronie TikToka (redirect z backendu). */
  readonly tiktok = input<string | null>(null);
  private readonly api = inject(Apis);
  private readonly auth = inject(AuthStore);
  private readonly toast = inject(ToastService);
  protected readonly post = signal<TiktokPost | null>(null);

  constructor() {
    effect(() => {
      const result = this.tiktok();
      if (result === 'connected') this.toast.show('Konto TikTok połączone');
      else if (result === 'denied') this.toast.show('Nie połączono konta TikTok: odmówiono zgody', 'info');
      else if (result === 'error') this.toast.show('Nie udało się połączyć konta TikTok. Spróbuj ponownie.', 'info');
    });
  }

  protected readonly connection = apiResource({ stream: () => this.api.tiktok.getConnection() });
  protected readonly tiktokVideos = apiResource({ params: () => (this.connection.value()?.connected ? true : undefined), stream: () => this.api.tiktok.listMyVideos() });
  protected readonly channelVideos = apiResource({ params: () => this.auth.user()?.channelId ?? undefined, stream: ({ params }) => this.api.tiktok.getVideos(params) });
  protected readonly postLabel = computed(() => ({ PROCESSING: 'w trakcie', PUBLISHED: 'opublikowano', FAILED: 'nie udało się', PRIVATE_ONLY: 'opublikowano jako prywatny' })[this.post()?.status ?? 'PROCESSING']);

  protected connect(): void {
    this.api.tiktok.getConnectUrl().subscribe({
      next: ({ url }) => {
        if (url) location.href = url;
        else (this.toast.show('Konto połączone (tryb przykładowy)'), this.connection.reload());
      },
      error: (e) => this.toast.error(e),
    });
  }

  protected disconnect(): void {
    this.api.tiktok.disconnect().subscribe({ next: () => (this.toast.show('Konto TikTok rozłączone'), this.connection.reload()), error: (e) => this.toast.error(e) });
  }

  protected sync(): void {
    this.api.tiktok.sync().subscribe({ next: () => (this.toast.show('Synchronizacja uruchomiona'), this.connection.reload(), this.tiktokVideos.reload()), error: (e) => this.toast.error(e) });
  }

  protected publish(offerId: string, title: string): void {
    this.api.tiktok.createPost({ offerId, title }).subscribe({ next: (p) => this.post.set(p), error: (e) => this.toast.error(e) });
  }

  protected refreshPost(publishId: string): void {
    this.api.tiktok.getPostStatus(publishId).subscribe({ next: (p) => this.post.set(p), error: (e) => this.toast.error(e) });
  }
}
