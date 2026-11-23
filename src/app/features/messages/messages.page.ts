import { ChangeDetectionStrategy, Component, computed, DestroyRef, effect, ElementRef, inject, input, signal, untracked, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { switchMap } from 'rxjs';
import { apiResource } from '../../core/api/api-resource';
import { Apis } from '../../core/api/apis';
import type { ChatMessage, ChatRole, PriceOffer } from '../../core/api/models';
import { parseZloty, pln } from '../../core/format/format';
import { describeError } from '../../core/http/api-error';
import { DateTimePipe, MoneyPipe, RelativeDayPipe } from '../../core/format/format.pipes';
import { type ChatEvent, ChatRealtimeService } from '../../core/realtime/chat-realtime.service';
import { SessionCounts } from '../../core/stores/session-counts';
import { ToastService } from '../../core/toast.service';
import { Avatar } from '../../ui/avatar';
import { ChatBubble } from '../../ui/chat-bubble';
import { Icon } from '../../ui/icon';
import { offerPrice } from '../../ui/offer-tile';
import { Sheet } from '../../ui/sheet';
import { StateView } from '../../ui/state-view';
import { Thumb } from '../../ui/thumb';

/**
 * Screen07 Wiadomości: lista rozmów (Wszystkie / Kupuję / Sprzedaję) i wątek z przypiętą ofertą, szybkimi odpowiedziami,
 * „Zaproponuj cenę”, załącznikiem (media-service) i blokowaniem. Web: dwa panele; mobile: lista albo wątek.
 * Nowe wiadomości na żywo przez WS /ws/chat (ChatRealtimeService); bez WS wątek odświeża się po wysłaniu.
 */
@Component({
  selector: 'r-messages-page',
  imports: [FormsModule, RouterLink, Avatar, ChatBubble, Icon, Thumb, StateView, Sheet, RelativeDayPipe, MoneyPipe, DateTimePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .panes { display: grid; min-height: calc(100vh - 64px - 120px); }
    @media (min-width: 800px) { .panes { grid-template-columns: 300px minmax(0, 1fr); border: 1px solid var(--line); border-radius: var(--radius-lg); overflow: hidden; min-height: calc(100vh - 64px - 64px); } .list { border-right: 1px solid var(--line); } }
    .list { padding: 8px; }
    .conv { display: flex; gap: 10px; align-items: center; padding: 10px 8px; border-radius: 12px; min-height: 64px; color: var(--ink); }
    .conv.on { background: var(--brand-tint); }
    .conv:hover { background: var(--surface-muted); }
    .ellipsis { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .thread { display: flex; flex-direction: column; min-width: 0; }
    .msgs { flex: 1; display: flex; flex-direction: column; gap: 8px; padding: 12px 16px; overflow-y: auto; max-height: calc(100vh - 64px - 300px); }
    .composer { padding: 8px 12px 14px; background: var(--surface-raised); border-top: 1px solid var(--line); }
    .pin { display: flex; gap: 10px; align-items: center; padding: 8px; margin: 12px 16px 0; }
    .pin .t { width: 72px; flex: none; }
    @media (max-width: 799.98px) { .hide-m { display: none !important; } }
  `,
  template: `
    <div class="page">
      <div class="panes">
        <section class="list" [class.hide-m]="!!id()" aria-label="Rozmowy">
          <h1 class="t-h1" style="padding:6px 8px 10px">Wiadomości</h1>
          <div class="r-chips" role="radiogroup" aria-label="Filtr rozmów" style="padding:0 8px 8px">
            @for (f of filters; track f.label) {
              <button type="button" class="r-chip" role="radio" [class.on]="role() === f.role" [attr.aria-checked]="role() === f.role" (click)="role.set(f.role)">{{ f.label }}</button>
            }
          </div>
          <r-state [res]="chats" emptyTitle="Brak rozmów" emptyText="Napisz do sprzedawcy z karty oferty." emptyIcon="chat">
            @for (c of chats.value()?.items ?? []; track c.id) {
              <a class="conv" [class.on]="c.id === id()" [routerLink]="['/wiadomosci', c.id]" [attr.aria-current]="c.id === id() ? 'page' : null">
                <r-avatar [name]="c.counterpart.name" />
                <div class="grow">
                  <div class="row"><b class="grow ellipsis">{{ c.counterpart.name }}</b><span class="r-time">{{ c.lastMessageAt | relativeDay }}</span></div>
                  <div class="r-meta ellipsis">{{ c.role === 'selling' ? 'Sprzedajesz · ' : '' }}{{ c.lastMessage || 'Nowa rozmowa' }}</div>
                </div>
                @if (c.unread) { <span class="r-status ok">{{ c.unread }}<span class="sr-only"> nieprzeczytane</span></span> }
              </a>
            }
          </r-state>
        </section>

        <section class="thread" [class.hide-m]="!id()" aria-label="Wątek">
          @if (!id()) {
            <div class="col" style="flex:1;align-items:center;justify-content:center;padding:32px;text-align:center">
              <r-icon name="chat" [size]="28" /><p class="t-cap" style="margin-top:8px">Wybierz rozmowę z listy.</p>
            </div>
          } @else {
            <r-state [res]="chat">
              @if (chat.value(); as c) {
                <div class="row" style="padding:8px 12px;border-bottom:1px solid var(--line)">
                  <a class="r-btn icon ghost sm only-mobile" routerLink="/wiadomosci" aria-label="Wróć do listy rozmów"><r-icon name="back" [size]="20" /></a>
                  <div class="grow">
                    <h2 class="t-h3">{{ c.counterpart.name }} @if (c.counterpart.verified) { <r-icon name="shield" [size]="14" tone="brandc" /> }</h2>
                    @if (c.responseTime) { <div class="t-cap">{{ c.responseTime }}</div> }
                  </div>
                  <span class="r-time" [attr.title]="'Połączenie na żywo: ' + realtime.status()">{{ realtime.status() === 'online' ? 'Na żywo' : '' }}</span>
                  <button type="button" class="r-btn icon ghost sm" (click)="blockOpen.set(true)" aria-label="Więcej opcji rozmowy"><r-icon name="more" [size]="20" /></button>
                </div>
                @if (c.offer; as o) {
                  <div class="r-card pin">
                    <div class="t"><r-thumb [tone]="o.tone" [placeholder]="o.placeholder" /></div>
                    <div class="grow"><a class="r-title" style="font-size:14px" [routerLink]="['/oferta', o.id]">{{ o.title }}</a><div class="r-price" style="font-size:16px">{{ price(o) }}</div></div>
                    @if (c.role === 'buying') {
                      @if (o.type === 'PRODUCT') {
                        @if (agreedPrice(); as ap) {
                          <a class="r-btn sm accent" [routerLink]="['/zamowienie']" [queryParams]="{ offerId: o.id, qty: 1, priceOfferId: ap.id, agreed: ap.price.amount }">Kup teraz za {{ ap.price | money }}</a>
                          <span class="t-cap">do {{ ap.expiresAt | dateTime }}</span>
                        } @else {
                          <a class="r-btn sm accent" [routerLink]="['/zamowienie']" [queryParams]="{ offerId: o.id, qty: 1 }">Kup teraz</a>
                        }
                      } @else {
                        <a class="r-btn sm accent" [routerLink]="['/oferta', o.id]">Zarezerwuj</a>
                      }
                    }
                  </div>
                }
                <div class="msgs" #msgs aria-live="polite">
                  @for (m of messages(); track m.id) {
                    <r-chat-bubble [message]="m" [canRespond]="c.role === 'selling'" (accept)="respondPrice($event, true)" (decline)="respondPrice($event, false)" />
                  } @empty {
                    <p class="t-cap" style="text-align:center">Zacznij rozmowę. Nie podawaj numeru telefonu, dopóki nie chcesz.</p>
                  }
                </div>
                @if (typing()) { <p class="t-cap" role="status" style="padding:0 16px">{{ c.counterpart.name }} pisze…</p> }
                @if (c.blocked) {
                  <p class="composer t-cap" role="status">Rozmowa jest zablokowana.</p>
                } @else {
                  <div class="composer">
                    @if (c.role === 'buying') {
                      <div class="r-chips" style="margin-bottom:8px" aria-label="Szybkie odpowiedzi">
                        @for (q of quickReplies.value() ?? []; track q) {
                          <button type="button" class="r-chip out" (click)="quick(q)">{{ q }}</button>
                        }
                      </div>
                    }
                    <form class="row" (ngSubmit)="send()">
                      <label class="r-btn icon ghost" style="cursor:pointer" aria-label="Dodaj załącznik">
                        <r-icon name="attach" /><input type="file" accept="image/*,application/pdf" class="sr-only" (change)="attach($event)" />
                      </label>
                      <label class="r-input grow" style="border-radius:24px"><span class="sr-only">Wiadomość</span><input name="text" placeholder="Napisz wiadomość" [(ngModel)]="text" autocomplete="off" (input)="realtime.sendTyping(c.id)" (keydown.enter)="onEnter($event)" /></label>
                      <button type="submit" class="r-btn icon" [disabled]="!text.trim() || sending()" aria-label="Wyślij"><r-icon name="send" /></button>
                    </form>
                  </div>
                }
              }
            </r-state>
          }
        </section>
      </div>
    </div>

    @if (priceOpen()) {
      <r-sheet title="Zaproponuj cenę" (closed)="priceOpen.set(false)">
        <form (ngSubmit)="proposePrice()">
          <label class="r-label" for="po">Twoja propozycja (zł)</label>
          <div class="r-input"><input id="po" name="po" inputmode="decimal" placeholder="np. 350,00" [(ngModel)]="priceText" /> zł</div>
          <button type="submit" class="r-btn block" style="margin-top:12px">Wyślij propozycję</button>
        </form>
      </r-sheet>
    }
    @if (blockOpen()) {
      <r-sheet title="Opcje rozmowy" (closed)="blockOpen.set(false)">
        <p class="t-cap" style="margin-bottom:12px">Po zablokowaniu rozmówca nie napisze do Ciebie, a Ty do niego. Blokady dotyczą wszystkich rozmów z tą osobą i nie da się ich cofnąć w aplikacji.</p>
        <button type="button" class="r-btn danger block" (click)="block()">Zablokuj rozmówcę</button>
      </r-sheet>
    }
  `,
})
export class MessagesPage {
  readonly id = input<string | undefined>(undefined);
  private readonly api = inject(Apis);
  private readonly toast = inject(ToastService);
  private readonly counts = inject(SessionCounts);
  private readonly router = inject(Router);
  protected readonly realtime = inject(ChatRealtimeService);
  private readonly msgsEl = viewChild<ElementRef<HTMLElement>>('msgs');

  protected readonly filters: { label: string; role: ChatRole | null }[] = [{ label: 'Wszystkie', role: null }, { label: 'Kupuję', role: 'buying' }, { label: 'Sprzedaję', role: 'selling' }];
  protected readonly role = signal<ChatRole | null>(null);
  protected readonly sending = signal(false);
  protected readonly priceOpen = signal(false);
  protected readonly blockOpen = signal(false);
  private readonly live = signal<ChatMessage[]>([]);
  /** Rozmówca pisze (zdarzenie z WebSocketu); gaśnie po 4 s bez kolejnego sygnału. */
  protected readonly typing = signal(false);
  private typingTimer: ReturnType<typeof setTimeout> | undefined;
  private readonly receiptTimers = new Set<ReturnType<typeof setTimeout>>();
  protected text = '';
  protected priceText = '';

  protected readonly chats = apiResource({ params: () => this.role(), stream: ({ params }) => this.api.chat.listChats(params) });
  protected readonly chat = apiResource({ params: () => this.id(), stream: ({ params }) => this.api.chat.getChat(params) });
  private readonly history = apiResource({ params: () => this.id(), stream: ({ params }) => this.api.chat.listMessages(params) });
  protected readonly quickReplies = apiResource({
    params: () => (this.chat.value() ? (this.chat.value()!.offer?.type === 'SERVICE' ? 'service' : 'offer') : undefined),
    stream: ({ params }) => this.api.chat.getQuickReplies(params),
  });
  /** Historia z REST plus wiadomości z WebSocketu, których historia jeszcze nie zawiera (po odświeżeniu nie dublują się). */
  protected readonly messages = computed(() => {
    const history = this.history.value()?.items ?? [];
    const known = new Set(history.map((m) => m.id));
    return [...history, ...this.live().filter((m) => m.chatId === this.id() && !known.has(m.id))];
  });

  constructor() {
    const tick = setInterval(() => this.now.set(Date.now()), 15_000);
    inject(DestroyRef).onDestroy(() => clearInterval(tick));
    this.realtime.connect();
    this.realtime.events.pipe(takeUntilDestroyed(inject(DestroyRef))).subscribe((e) => this.onLive(e));
    inject(DestroyRef).onDestroy(() => {
      clearTimeout(this.typingTimer);
      this.clearReceiptTimers();
    });
    // Wejście w wątek oznacza go jako przeczytany.
    effect(() => {
      const id = this.id();
      if (!id) return;
      this.live.set([]);
      this.typing.set(false);
      this.clearReceiptTimers();
      this.markRead(id);
    });
    // Po (ponownym) połączeniu z kanałem na żywo dociągamy to, co mogło przyjść, zanim subskrypcja zaczęła działać.
    effect(() => {
      if (this.realtime.status() !== 'online') return;
      untracked(() => {
        const id = this.id();
        if (!id) return;
        this.refreshHistory();
        this.markRead(id);
      });
    });
    effect(() => {
      this.messages();
      queueMicrotask(() => this.msgsEl()?.nativeElement.scrollTo({ top: 1e9 }));
    });
  }

  /**
   * Zdarzenia z chat-service: wiadomość w otwartej rozmowie od razu jest przeczytana (rozmówca zobaczy „Przeczytano”),
   * w innej podbija liczniki i listę; „przeczytano” od rozmówcy odświeża statusy; „pisze…” pokazuje wskaźnik.
   */
  private onLive(e: ChatEvent): void {
    const open = e.chatId === this.id();
    if (e.type === 'typing') {
      if (open) this.showTyping();
      return;
    }
    if (e.type === 'read' || e.type === 'price-decided') {
      if (open) this.refreshHistory();
      return;
    }
    if (e.message && open) {
      this.live.update((l) => [...l, e.message!]);
      this.typing.set(false);
      // Lista i liczniki dopiero po zapisie „przeczytano”, inaczej odczyt może wyprzedzić zapis i pokazać stary licznik.
      this.markRead(e.chatId);
      return;
    }
    this.counts.refresh();
    this.chats.reload();
  }

  /** Oznacza rozmowę jako przeczytaną, a po odpowiedzi serwera odświeża liczniki i listę rozmów. */
  private markRead(chatId: string): void {
    this.api.chat.markAsRead(chatId).subscribe({
      next: () => {
        this.counts.refresh();
        this.chats.reload();
      },
      error: () => undefined,
    });
  }

  /** Odświeża historię; Angular odrzuca `reload()` w trakcie pierwszego ładowania, więc wtedy ponawiamy za chwilę. */
  private refreshHistory(retries = 3): void {
    if (this.history.reload() || retries <= 0) return;
    this.receiptTimer(() => this.refreshHistory(retries - 1), 300);
  }

  /**
   * Zdarzenie „przeczytano” może przepaść (rozmówca dopiero się łączy) albo wyprzedzić odpowiedź na wysyłkę, więc po wysyłce
   * sprawdzamy status jeszcze kilka razy, dopóki któraś z moich wiadomości ma „Wysłano”. To tylko 3 odczyty na wiadomość.
   */
  private recheckReceipt(): void {
    for (const delay of [1500, 5000, 15000]) {
      this.receiptTimer(() => {
        if (this.messages().some((m) => m.mine && m.status === 'Wysłano')) this.refreshHistory();
      }, delay);
    }
  }

  private receiptTimer(action: () => void, delay: number): void {
    const timer = setTimeout(() => {
      this.receiptTimers.delete(timer);
      action();
    }, delay);
    this.receiptTimers.add(timer);
  }

  private clearReceiptTimers(): void {
    this.receiptTimers.forEach((timer) => clearTimeout(timer));
    this.receiptTimers.clear();
  }

  private showTyping(): void {
    this.typing.set(true);
    clearTimeout(this.typingTimer);
    this.typingTimer = setTimeout(() => this.typing.set(false), 4000);
  }

  /** Najnowsza zaakceptowana, nieużyta i jeszcze ważna cena z tej rozmowy: „Kup teraz” kupuje po niej. */
  /** Czas do sprawdzania ważności uzgodnionej ceny: po upływie terminu przycisk „Kup teraz za…” znika bez przeładowania. */
  private readonly now = signal(Date.now());
  protected readonly agreedPrice = computed(() => {
    const now = this.now();
    const valid = this.messages()
      .map((m) => m.priceOffer)
      .filter((po): po is PriceOffer => !!po && po.status === 'ACCEPTED' && !po.used && !!po.expiresAt && new Date(po.expiresAt).getTime() > now);
    return valid.at(-1) ?? null;
  });

  protected price(o: Parameters<typeof offerPrice>[0]): string {
    return offerPrice(o);
  }

  /**
   * Enter wysyła od razu, bez czekania na odblokowanie przycisku „Wyślij”: przeglądarka nie wysyła formularza, gdy jego
   * domyślny przycisk jest wyłączony, a ten odblokowuje się dopiero po odświeżeniu widoku (po szybkim wpisaniu tekstu Enter
   * bywał ignorowany, a kolejny tekst doklejał się do poprzedniego). Podczas składania znaków (IME) Enter zatwierdza tekst.
   */
  protected onEnter(event: Event): void {
    if ((event as KeyboardEvent).isComposing) return;
    event.preventDefault();
    this.send();
  }

  protected quick(q: string): void {
    if (q === 'Zaproponuj cenę') {
      this.priceOpen.set(true);
      return;
    }
    this.text = q;
    this.send();
  }

  protected send(): void {
    const id = this.id();
    const text = this.text.trim();
    if (!id || !text) return;
    this.sending.set(true);
    this.api.chat.createMessage(id, { text }).subscribe({
      next: () => {
        this.text = '';
        this.sending.set(false);
        this.refreshHistory();
        this.chats.reload();
        this.recheckReceipt();
      },
      error: (e) => {
        this.sending.set(false);
        this.toast.error(e);
      },
    });
  }

  protected attach(event: Event): void {
    const file = (event.target as HTMLInputElement).files?.[0];
    const id = this.id();
    if (!file || !id) return;
    this.api.media
      .upload(file, 'CHAT_ATTACHMENT')
      .pipe(
        switchMap((media) => this.api.chat.createMessage(id, { text: `Załącznik: ${file.name}`, attachmentMediaId: media.id })),
      )
      .subscribe({ next: () => (this.refreshHistory(), this.chats.reload(), this.recheckReceipt()), error: (e) => {
        // Błąd pliku (typ, rozmiar) to sam komunikat, bez „Sprawdź dane.” jak przy formularzu.
        const view = describeError(e);
        if (view.status === 400 || view.status === 422) this.toast.show(view.detail, 'error');
        else this.toast.error(e);
      },
    });
  }

  protected proposePrice(): void {
    const amount = parseZloty(this.priceText);
    const id = this.id();
    if (!amount || !id) {
      this.toast.show('Wpisz kwotę, np. 350,00', 'info');
      return;
    }
    this.api.chat.createPriceOffer(id, pln(amount)).subscribe({
      next: () => {
        this.priceOpen.set(false);
        this.priceText = '';
        this.refreshHistory();
        this.chats.reload();
        this.recheckReceipt();
      },
      error: (e) => this.toast.error(e),
    });
  }

  protected respondPrice(priceOfferId: string, accept: boolean): void {
    const id = this.id()!;
    (accept ? this.api.chat.acceptPriceOffer(id, priceOfferId) : this.api.chat.declinePriceOffer(id, priceOfferId)).subscribe({
      next: () => {
        this.toast.show(accept ? 'Propozycja przyjęta' : 'Propozycja odrzucona');
        this.refreshHistory();
      },
      error: (e) => this.toast.error(e),
    });
  }

  protected block(): void {
    this.api.chat.blockParticipant(this.id()!).subscribe({
      next: () => {
        this.blockOpen.set(false);
        this.toast.show('Rozmówca zablokowany');
        this.chat.reload();
      },
      error: (e) => this.toast.error(e),
    });
  }
}
