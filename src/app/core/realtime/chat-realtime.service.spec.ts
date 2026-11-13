import { TestBed } from '@angular/core/testing';
import type { Client, StompConfig } from '@stomp/stompjs';
import { of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiModeService } from '../api-mode';
import { Apis } from '../api/apis';
import { AuthStore } from '../auth/auth.store';
import { ChatRealtimeService, STOMP_CLIENT_FACTORY, type ChatEvent } from './chat-realtime.service';

/** Atrapa klienta STOMP: zapamiętuje konfigurację, żeby test mógł wywołać jej zwrotki (onConnect, onStompError…). */
class FakeClient {
  connectHeaders: Record<string, string> = {};
  activate = vi.fn();
  deactivate = vi.fn(() => Promise.resolve());
  subscribe = vi.fn();
  publish = vi.fn();
  constructor(readonly config: StompConfig) {
    this.connectHeaders = (config.connectHeaders ?? {}) as Record<string, string>;
  }
}

/**
 * Kanał na żywo czatu: ponowne łączenie z aktualnym tokenem, odnowienie tokenu po odrzuceniu połączenia, rezygnacja po
 * trzech odrzuceniach z rzędu, odbiór zdarzeń i ograniczenie „pisze…”.
 */
describe('ChatRealtimeService', () => {
  let clients: FakeClient[];
  let token: string;
  let loggedIn: boolean;
  let unreadCount: ReturnType<typeof vi.fn>;
  let service: ChatRealtimeService;

  const first = () => clients[0];
  const reject = (client = first()) => client.config.onStompError!({} as never);

  beforeEach(() => {
    clients = [];
    token = 'tok-1';
    loggedIn = true;
    unreadCount = vi.fn(() => of({ count: 0 }));
    TestBed.configureTestingModule({
      providers: [
        { provide: AuthStore, useValue: { isLoggedIn: () => loggedIn, accessToken: () => token } },
        { provide: ApiModeService, useValue: { mode: () => 'live' } },
        { provide: Apis, useValue: { chat: { getUnreadCount: unreadCount } } },
        {
          provide: STOMP_CLIENT_FACTORY,
          useValue: (config: StompConfig) => {
            const client = new FakeClient(config);
            clients.push(client);
            return client as unknown as Client;
          },
        },
      ],
    });
    service = TestBed.inject(ChatRealtimeService);
  });

  afterEach(() => vi.useRealTimers());

  it('łączy się z ponawianiem co 5 s i bierze aktualny token przy każdej próbie', () => {
    service.connect();
    expect(clients).toHaveLength(1);
    expect(first().activate).toHaveBeenCalled();
    expect(first().config.reconnectDelay).toBe(5000);
    expect(first().config.connectHeaders).toEqual({ Authorization: 'Bearer tok-1' });
    expect(service.status()).toBe('connecting');

    token = 'tok-2';
    first().config.beforeConnect!(first() as unknown as Client);
    expect(first().connectHeaders).toEqual({ Authorization: 'Bearer tok-2' });
    expect(service.status()).toBe('connecting');
  });

  it('nie łączy drugi raz, bez logowania ani w trybie mock', () => {
    service.connect();
    service.connect();
    expect(clients).toHaveLength(1);

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        { provide: AuthStore, useValue: { isLoggedIn: () => false, accessToken: () => null } },
        { provide: ApiModeService, useValue: { mode: () => 'live' } },
        { provide: Apis, useValue: { chat: { getUnreadCount: unreadCount } } },
        { provide: STOMP_CLIENT_FACTORY, useValue: () => { throw new Error('nie powinno powstać'); } },
      ],
    });
    TestBed.inject(ChatRealtimeService).connect();
    expect(TestBed.inject(ChatRealtimeService).status()).toBe('off');
  });

  it('po wylogowaniu kolejna próba łączenia kończy połączenie', () => {
    service.connect();
    loggedIn = false;
    first().config.beforeConnect!(first() as unknown as Client);
    expect(first().deactivate).toHaveBeenCalled();
    expect(service.status()).toBe('off');
  });

  it('odrzucenie połączenia odnawia token zapytaniem HTTP, a po trzech odrzuceniach z rzędu rezygnuje', () => {
    service.connect();
    for (let i = 1; i <= 3; i++) {
      reject();
      expect(unreadCount).toHaveBeenCalledTimes(i);
      expect(service.status()).toBe('offline');
      expect(first().deactivate).not.toHaveBeenCalled();
    }
    reject();
    expect(first().deactivate).toHaveBeenCalledTimes(1);
    expect(service.status()).toBe('off');
    expect(unreadCount).toHaveBeenCalledTimes(3);

    // Następne wejście na stronę rozmów łączy od nowa nowym klientem.
    service.connect();
    expect(clients).toHaveLength(2);
  });

  it('udane połączenie zeruje licznik odrzuceń', () => {
    service.connect();
    reject();
    reject();
    first().config.onConnect!({} as never);
    expect(service.status()).toBe('online');
    reject();
    reject();
    reject();
    expect(first().deactivate).not.toHaveBeenCalled();
    expect(unreadCount).toHaveBeenCalledTimes(5);
  });

  it('subskrybuje własną kolejkę i przekazuje zdarzenia, pomijając nieczytelne ramki', () => {
    const received: ChatEvent[] = [];
    service.events.subscribe((e) => received.push(e));
    service.connect();
    first().config.onConnect!({} as never);
    expect(first().subscribe).toHaveBeenCalledWith('/user/queue/chat', expect.any(Function));
    const onFrame = first().subscribe.mock.calls[0][1] as (frame: { body: string }) => void;
    onFrame({ body: JSON.stringify({ type: 'typing', chatId: 'c1' }) });
    onFrame({ body: 'to nie jest json' });
    expect(received).toEqual([{ type: 'typing', chatId: 'c1' }]);
  });

  it('zerwanie połączenia ustawia status „offline”, a nowa próba „connecting”', () => {
    service.connect();
    first().config.onConnect!({} as never);
    first().config.onWebSocketClose!({} as never);
    expect(service.status()).toBe('offline');
    first().config.beforeConnect!(first() as unknown as Client);
    expect(service.status()).toBe('connecting');
  });

  it('„pisze…” wysyła najwyżej raz na 2,5 s i tylko przy połączeniu na żywo', () => {
    vi.useFakeTimers();
    service.connect();
    service.sendTyping('c1');
    expect(first().publish).not.toHaveBeenCalled();

    first().config.onConnect!({} as never);
    service.sendTyping('c1');
    service.sendTyping('c1');
    expect(first().publish).toHaveBeenCalledTimes(1);
    expect(first().publish).toHaveBeenCalledWith({ destination: '/app/chat.typing', body: JSON.stringify({ chatId: 'c1' }) });
    vi.advanceTimersByTime(2600);
    service.sendTyping('c1');
    expect(first().publish).toHaveBeenCalledTimes(2);
  });
});
