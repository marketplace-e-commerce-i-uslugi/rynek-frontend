import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { apiResource } from '../../core/api/api-resource';
import { Apis } from '../../core/api/apis';
import type { Review } from '../../core/api/models';
import { AuthStore } from '../../core/auth/auth.store';
import { CompactPipe, ShortDatePipe } from '../../core/format/format.pipes';
import { ToastService } from '../../core/toast.service';
import { Avatar } from '../../ui/avatar';
import { StateView } from '../../ui/state-view';

/** Opinie o kanale: engagement /channels/{id}/reviews, /rating-summary, odpowiedź sprzedawcy POST /reviews/{id}/reply. */
@Component({
  selector: 'r-seller-reviews-page',
  imports: [FormsModule, Avatar, StateView, CompactPipe, ShortDatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page narrow">
      <h1 class="t-h1" style="margin-bottom:12px">Opinie</h1>
      @if (summary.value(); as s) {
        <div class="r-card row" style="gap:16px"><div class="t-display">{{ s.average.toFixed(1).replace('.', ',') }}</div><div class="t-cap">Liczba opinii: {{ s.count | compact }} · z oceną 5★: {{ s.distribution['5'] | compact }}</div></div>
      }
      <r-state [res]="reviews" emptyTitle="Brak opinii" emptyIcon="star">
        @for (r of reviews.value()?.items ?? []; track r.id) {
          <article class="r-card" style="margin-top:10px">
            <div class="row"><r-avatar [name]="r.author.name" size="sm" /><b class="grow">{{ r.author.name }}</b><span class="r-meta">{{ r.rating }}/5 · {{ r.createdAt | shortDate }}</span></div>
            @if (r.offerTitle) { <div class="t-cap">{{ r.offerTitle }}</div> }
            <p style="margin-top:6px">{{ r.text }}</p>
            @if (r.reply) {
              <p class="r-meta" style="margin-top:6px"><b style="color:var(--ink)">Twoja odpowiedź:</b> {{ r.reply.text }}</p>
            } @else if (replyFor() === r.id) {
              <form class="row" style="margin-top:8px" (ngSubmit)="reply(r)"><label class="r-input grow"><span class="sr-only">Odpowiedź</span><input name="reply" [(ngModel)]="text" placeholder="Podziękuj lub wyjaśnij" /></label><button type="submit" class="r-btn sm" [disabled]="!text.trim()">Wyślij</button></form>
            } @else {
              <button type="button" class="r-btn sm ghost" style="margin-top:8px" (click)="replyFor.set(r.id); text = ''">Odpowiedz</button>
            }
          </article>
        }
      </r-state>
    </div>
  `,
})
export class SellerReviewsPage {
  private readonly api = inject(Apis);
  private readonly auth = inject(AuthStore);
  private readonly toast = inject(ToastService);
  protected readonly replyFor = signal<string | null>(null);
  protected text = '';
  protected readonly reviews = apiResource({ params: () => this.auth.user()?.channelId ?? undefined, stream: ({ params }) => this.api.engagement.listReviews(params) });
  protected readonly summary = apiResource({ params: () => this.auth.user()?.channelId ?? undefined, stream: ({ params }) => this.api.engagement.getRatingSummary(params) });

  protected reply(r: Review): void {
    this.api.engagement.replyToReview(r.id, this.text.trim()).subscribe({ next: () => (this.replyFor.set(null), this.toast.show('Odpowiedź opublikowana'), this.reviews.reload()), error: (e) => this.toast.error(e) });
  }
}
