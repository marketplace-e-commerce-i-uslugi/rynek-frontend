import { DestroyRef, inject, Injectable, InjectionToken, signal } from '@angular/core';
import { Client, IMessage, type StompConfig } from '@stomp/stompjs';
import { Subject } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ApiModeService } from '../api-mode';
import { Apis } from '../api/apis';
import type { ChatMessage } from '../api/models';
import { AuthStore } from '../auth/auth.store';

const MAX_AUTH_FAILURES = 3;

/** Fabryka klienta STOMP; w testach podmieniana na atrapę, żeby sprawdzić łączenie bez prawdziwego WebSocketu. */
export const STOMP_CLIENT_FACTORY = new InjectionToken<(config: StompConfig) => Client>('STOMP_CLIENT_FACTORY', {
  providedIn: 'root',
  factory: () => (config) => new Client(config),
});

export type RealtimeStatus = 'off' | 'connecting' | 'online' | 'offline';

export interface ChatEvent {
  type: 'message' | 'read' | 'typing' | 'price-decided';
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
  private readonly api = inject(Apis);
  private readonly createClient = inject(STOMP_CLIENT_FACTORY);
  private client: Client | null = null;
  private lastTyping = 0;
  /** Kolejne odrzucenia ramki CONNECT z rzędu; po {@link MAX_AUTH_FAILURES} rezygnujemy do następnego wejścia na stronę. */
  private authFailures = 0;

  readonly status = signal<RealtimeStatus>('off');
  readonly events = new Subject<ChatEvent>();

  constructor() {
    inject(DestroyRef).onDestroy(() => this.disconnect());
  }

  connect(): void {
    if (this.client || this.apiMode.mode() === 'mock' || !this.auth.isLoggedIn()) return;
    const protocol = location.protocol === 'https:' ? 'wss' : 'ws';
    this.status.set('connecting');
    this.client = this.createClient({
      brokerURL: `${protocol}://${location.host}${environment.wsUrl}`,
      connectHeaders: { Authorization: `Bearer ${this.auth.accessToken() ?? ''}` },
      // Po zerwaniu (sen komputera, restart serwisu, przerwa w sieci) łączymy się ponownie co 5 s, z aktualnym tokenem.
      reconnectDelay: 5000,
      beforeConnect: (client) => {
        if (!this.auth.isLoggedIn()) {
          this.disconnect();
          return;
        }
        client.connectHeaders = { Authorization: `Bearer ${this.auth.accessToken() ?? ''}` };
        this.status.set('connecting');
      },
      onConnect: () => {
        this.authFailures = 0;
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
      onStompError: () => {
        this.status.set('offline');
        this.onRejected();
      },
      onWebSocketError: () => this.status.set('offline'),
    });
    this.client.activate();
  }

  /** „Pisze…” wysyłamy najwyżej raz na 2,5 s, a nie przy każdym naciśnięciu klawisza. */
  sendTyping(chatId: string): void {
    const now = Date.now();
    if (this.status() !== 'online' || now - this.lastTyping < 2500) return;
    this.lastTyping = now;
    this.client?.publish({ destination: '/app/chat.typing', body: JSON.stringify({ chatId }) });
  }

  /**
   * Serwer odrzucił połączenie (najczęściej wygasły token, który odnawiamy leniwie przy zapytaniach HTTP). Zwykłe zapytanie
   * odnawia token, a kolejna próba łączenia bierze już nowy. Po {@link MAX_AUTH_FAILURES} odrzuceniach z rzędu rezygnujemy,
   * a następne wejście na stronę rozmów łączy od nowa.
   */
  private onRejected(): void {
    if (++this.authFailures > MAX_AUTH_FAILURES) {
      this.disconnect();
      return;
    }
    this.api.chat.getUnreadCount().subscribe({ error: () => undefined });
  }

  disconnect(): void {
    void this.client?.deactivate();
    this.client = null;
    this.status.set('off');
  }
}
