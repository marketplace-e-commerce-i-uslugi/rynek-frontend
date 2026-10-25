import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { apiResource } from '../../core/api/api-resource';
import { Apis } from '../../core/api/apis';
import type { AppNotification } from '../../core/api/models';
import { RelativeDayPipe } from '../../core/format/format.pipes';
import { SessionCounts } from '../../core/stores/session-counts';
import { ToastService } from '../../core/toast.service';
import { Icon } from '../../ui/icon';
import { PageHeader } from '../../ui/page-header';
import { StateView } from '../../ui/state-view';

/** Dzwonek: notification GET /notifications, POST /{id}/read, POST /read-all. */
@Component({
  selector: 'r-notifications-page',
  imports: [Icon, PageHeader, StateView, RelativeDayPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .n { display: flex; gap: 12px; align-items: flex-start; width: 100%; text-align: left; border: 0; background: none; cursor: pointer; padding: 12px 8px; border-bottom: 1px solid var(--line); color: var(--ink); font: inherit; }
    .n.unread { background: var(--brand-tint); border-radius: var(--radius-md); }
  `,
  template: `
    <div class="page narrow">
      <r-page-header title="Powiadomienia" [large]="true"><button type="button" class="r-btn sm ghost" (click)="readAll()">Oznacz wszystkie jako przeczytane</button></r-page-header>
      <r-state [res]="list" emptyTitle="Brak powiadomień" emptyIcon="bell">
        @for (n of list.value()?.items ?? []; track n.id) {
          <button type="button" class="n" [class.unread]="!n.read" (click)="open(n)">
            <r-icon name="bell" [size]="20" [tone]="n.read ? 'muted' : 'brandc'" />
            <span class="grow"><b>{{ n.title }}</b>@if (!n.read) { <span class="sr-only"> (nowe)</span> }<span class="r-meta" style="display:block">{{ n.body }}</span></span>
            <span class="r-time">{{ n.createdAt | relativeDay }}</span>
          </button>
        }
      </r-state>
    </div>
  `,
})
export class NotificationsPage {
  private readonly api = inject(Apis);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly counts = inject(SessionCounts);
  protected readonly list = apiResource({ stream: () => this.api.notification.listNotifications() });

  protected open(n: AppNotification): void {
    const go = (): void => {
      if (n.link) void this.router.navigateByUrl(n.link);
      else this.list.reload();
    };
    if (n.read) {
      go();
      return;
    }
    this.api.notification.markAsRead(n.id).subscribe({
      next: () => {
        this.counts.refresh();
        go();
      },
      error: (e) => this.toast.error(e),
    });
  }

  protected readAll(): void {
    this.api.notification.markAllAsRead().subscribe({ next: () => (this.list.reload(), this.counts.refresh()), error: (e) => this.toast.error(e) });
  }
}
