import { inject, Injectable, signal } from '@angular/core';
import { ChannelApi } from '../api/channel.api';
import { ChatApi } from '../api/chat.api';
import type { FollowedChannel } from '../api/models';
import { NotificationApi } from '../api/notification.api';
import { AuthStore } from '../auth/auth.store';

/** Dane nagłówka i nawigacji: nieprzeczytane wiadomości, powiadomienia, obserwowane kanały. */
@Injectable({ providedIn: 'root' })
export class SessionCounts {
  private readonly auth = inject(AuthStore);
  private readonly chat = inject(ChatApi);
  private readonly notifications = inject(NotificationApi);
  private readonly channels = inject(ChannelApi);

  readonly unreadMessages = signal(0);
  readonly unreadNotifications = signal(0);
  readonly followed = signal<FollowedChannel[]>([]);

  refresh(): void {
    if (!this.auth.isLoggedIn()) {
      this.unreadMessages.set(0);
      this.unreadNotifications.set(0);
      this.followed.set([]);
      return;
    }
    this.chat.getUnreadCount().subscribe({ next: (r) => this.unreadMessages.set(r.count), error: () => this.unreadMessages.set(0) });
    this.notifications.listNotifications().subscribe({
      next: (p) => this.unreadNotifications.set(p.items.filter((n) => !n.read).length),
      error: () => this.unreadNotifications.set(0),
    });
    this.channels.listFollowedChannels().subscribe({ next: (list) => this.followed.set(list), error: () => this.followed.set([]) });
  }
}
