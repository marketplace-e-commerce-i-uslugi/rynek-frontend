import { DestroyRef, inject, Injectable, signal } from '@angular/core';
import { Client, IMessage } from '@stomp/stompjs';
import { Subject } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ApiModeService } from '../api-mode';
import type { ChatMessage } from '../api/models';
import { AuthStore } from '../auth/auth.store';

export type RealtimeStatus = 'off' | 'connecting' | 'online' | 'offline';

export interface ChatEvent {
  type: 'message' | 'read' | 'typing';
  chatId: string;
  message?: ChatMessage;
}

/**
 * Kanał na żywo chat-service: STOMP przez WebSocket /ws/chat (gateway → chat-service).
 * Jeśli serwer nie odpowiada (szkielet, tryb mock), czat działa dalej przez REST — status 'offline'.
 * Kontrakt tematów (/user/queue/chat) jest propozycją do rynek-contracts.
 */
@Injectable({ providedIn: 'root' })
export class ChatRealtimeService {
  private readonly auth = inject(AuthStore);
  private readonly apiMode = inject(ApiModeService);
  private client: Client | null = null;

  readonly status = signal<RealtimeStatus>('off');
  readonly events = new Subject<ChatEvent>();

  constructor() {
    inject(DestroyRef).onDestroy(() => this.disconnect());
  }

  connect(): void {
    if (this.client || this.apiMode.mode() === 'mock' || !this.auth.isLoggedIn()) return;
    const protocol = location.protocol === 'https:' ? 'wss' : 'ws';
    this.status.set('connecting');
    this.client = new Client({
      brokerURL: `${protocol}://${location.host}${environment.wsUrl}`,
      connectHeaders: { Authorization: `Bearer ${this.auth.accessToken() ?? ''}` },
      reconnectDelay: 0,
      onConnect: () => {
        this.status.set('online');
        this.client?.subscribe('/user/queue/chat', (frame: IMessage) => {
          try {
            this.events.next(JSON.parse(frame.body) as ChatEvent);
          } catch {
            /* nieznany format ramki — pomijamy */
          }
        });
      },
      onWebSocketClose: () => this.status.set('offline'),
      onStompError: () => this.status.set('offline'),
      onWebSocketError: () => this.status.set('offline'),
    });
    this.client.activate();
  }

  sendTyping(chatId: string): void {
    if (this.status() === 'online') this.client?.publish({ destination: '/app/chat.typing', body: JSON.stringify({ chatId }) });
  }

  disconnect(): void {
    void this.client?.deactivate();
    this.client = null;
    this.status.set('off');
  }
}
