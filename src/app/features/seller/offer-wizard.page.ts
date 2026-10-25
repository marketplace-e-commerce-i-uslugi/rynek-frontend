import { afterNextRender, ChangeDetectionStrategy, Component, computed, effect, ElementRef, inject, Injector, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { catchError, concatMap, EMPTY, forkJoin, from, Observable, of, switchMap, tap } from 'rxjs';
import { apiResource } from '../../core/api/api-resource';
import { Apis } from '../../core/api/apis';
import type { Media, Offer, OfferCard, OfferCondition, OfferType, Video } from '../../core/api/models';
import { AuthStore } from '../../core/auth/auth.store';
import { formatMoney, parseZloty, pln } from '../../core/format/format';
import { moveItem } from '../../core/move-item';
import { ToastService } from '../../core/toast.service';
import { Icon } from '../../ui/icon';
import { OfferTile } from '../../ui/offer-tile';
import { PageHeader } from '../../ui/page-header';
import { Thumb } from '../../ui/thumb';

type VideoPath = 'tiktok' | 'link' | 'record';
interface Photo {
  media: Media;
  name: string;
  alt: string;
}

const CONDITIONS: OfferCondition[] = ['Nowy', 'Używany', 'Poleasingowy', 'Uszkodzony'];

/**
 * Screen06 Kreator oferty w 3 krokach, szkic zapisywany po każdym kroku (catalog POST /offers, PATCH /offers/{id}).
 *  1. Zdjęcia i film — media-service (uploads → complete, altText, usuwanie), film: (A) z połączonego TikToka
 *     (tiktok /me/videos + /attach), (B) link (POST /videos/by-link), (C) nagraj i opublikuj (POST /tiktok/posts, wymaga audytu);
 *     napisy wymagane przed publikacją.
 *  2. Szczegóły — Produkt/Usługa, tytuł (70 zn.), kategoria + atrybuty (catalog /categories, /attributes), cena, stan, opis;
 *     usługa: cennik „od…”, jednostka, obszar, czas, zaliczka (PUT /service-details).
 *  3. Publikacja — podgląd karty, jakość oferty (GET /quality-score), POST /publish; media: PUT /offers/{id}/media.
 */
@Component({
  selector: 'r-offer-wizard-page',
  imports: [FormsModule, RouterLink, Icon, OfferTile, PageHeader, Thumb],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .layout { display: grid; gap: 24px; align-items: start; }
    @media (min-width: 1000px) { .layout { grid-template-columns: minmax(0, 420px) minmax(0, 1fr); } .preview { position: sticky; top: 80px; } }
    .drop { min-height: 110px; }
    .photos { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; margin-top: 10px; }
    .photo { position: relative; }
    .photo button { position: absolute; top: 6px; right: 6px; }
    .grip { cursor: grab; border-radius: var(--radius-md); }
    .grip:focus-visible { outline: 3px solid var(--focus); outline-offset: 2px; }
    .photo.dragging { opacity: .4; }
    .photo.over .grip { outline: 2px dashed var(--accent); outline-offset: 2px; }
    .paths { display: grid; gap: 8px; margin-top: 10px; }
    .sticky-cta { position: sticky; bottom: 76px; margin: 16px -16px 0; z-index: 10; }
    @media (min-width: 800px) { .sticky-cta { bottom: 0; margin: 16px 0 0; border-radius: var(--radius-lg); } }
  `,
  template: `
    <div class="page medium">
      <r-page-header [title]="id() ? 'Edycja oferty' : 'Nowa oferta'"><span class="t-cap">{{ step() }} z 3</span></r-page-header>
      <div class="r-step" aria-hidden="true"><i class="on"></i><i [class.on]="step() >= 2"></i><i [class.on]="step() === 3"></i></div>
      <p class="sr-only" aria-live="polite">Krok {{ step() }} z 3</p>

      <div class="layout" style="margin-top:12px">
        <div>
          @switch (step()) {
            @case (1) {
              <h2 class="t-h2" style="margin:8px 0 4px">Zdjęcia i film</h2>
              <p class="t-cap" style="margin-bottom:12px">Oferty z filmem są lepiej widoczne w feedzie.</p>

              <div class="g2">
                <label class="r-opt dashed drop" [class.on]="!!video()" style="cursor:pointer">
                  <r-icon name="video" [size]="28" /><span class="t-cap" style="color:var(--ink)">{{ video() ? 'Film: ' + video()!.title : 'Film 16:9 do 3 min' }}</span>
                  <input type="radio" class="sr-only" name="vt" (change)="videoKind.set('long')" />
                </label>
                <label class="r-opt dashed drop" [class.on]="videoKind() === 'short'" style="cursor:pointer">
                  <r-icon name="play" [size]="28" /><span class="t-cap" style="color:var(--ink)">Short 9:16 do 60 s</span>
                  <input type="radio" class="sr-only" name="vt" (change)="videoKind.set('short')" />
                </label>
              </div>

              <fieldset style="border:0;margin:0;padding:0">
                <legend class="t-over" style="margin-top:12px">Skąd film?</legend>
                <div class="paths">
                  @for (p of paths; track p.id) {
                    <label class="r-opt" [class.on]="videoPath() === p.id"><input type="radio" class="sr-only" name="vp" [checked]="videoPath() === p.id" (change)="videoPath.set(p.id)" /><span class="r-rd" [class.on]="videoPath() === p.id" aria-hidden="true"></span><span class="grow"><b>{{ p.label }}</b><span class="t-cap" style="display:block;color:var(--ink)">{{ p.hint }}</span></span></label>
                  }
                </div>
              </fieldset>
              @switch (videoPath()) {
                @case ('tiktok') {
                  @if (connection.value()?.connected) {
                    <div class="photos">
                      @for (v of tiktokVideos.value()?.items ?? []; track v.externalVideoId) {
                        <button type="button" class="r-opt dashed" style="padding:6px" (click)="attach(v.externalVideoId)"><r-thumb [tone]="2" [placeholder]="v.title" [video]="true" [durationSec]="v.durationSec" /><span class="t-cap">{{ v.title }}</span></button>
                      }
                    </div>
                  } @else {
                    <div class="r-card" style="margin-top:10px"><p class="t-cap">Konto TikTok nie jest połączone.</p><a class="r-btn sm" style="margin-top:8px" routerLink="/sprzedawca/filmy">Połącz konto TikTok</a></div>
                  }
                }
                @case ('link') {
                  <form class="row" style="margin-top:10px" (ngSubmit)="addLink()"><label class="r-input grow"><span class="sr-only">Link do filmu TikTok</span><input name="link" [(ngModel)]="link" placeholder="https://www.tiktok.com/@konto/video/…" /></label><button type="submit" class="r-btn sm" [disabled]="!link.trim()">Dodaj</button></form>
                }
                @case ('record') {
                  <div class="r-card" style="margin-top:10px">
                    <p class="t-cap">Nagrany film opublikujemy na Twoim koncie TikTok i podepniemy pod ofertę. Do czasu audytu aplikacji przez TikTok post będzie prywatny.</p>
                    <button type="button" class="r-btn sm" style="margin-top:8px" (click)="publishToTiktok()" [disabled]="!draftId()">Opublikuj na TikTok</button>
                    @if (!draftId()) { <p class="t-cap" style="margin-top:4px">Najpierw zapisz szkic (przycisk „Dalej”).</p> }
                  </div>
                }
              }

              <div class="t-over" style="margin-top:16px">Zdjęcia</div>
              @if (photos().length > 1) { <p class="t-cap" style="margin-top:4px">Przeciągnij zdjęcie, żeby zmienić kolejność. Pierwsze jest miniaturą oferty.</p> }
              <p class="sr-only" aria-live="polite">{{ moved() }}</p>
              <div class="photos" role="list" aria-label="Zdjęcia oferty">
                @for (p of photos(); track p.media.id; let i = $index) {
                  <div class="photo" role="listitem" [class.dragging]="dragFrom() === i" [class.over]="dragOver() === i && dragFrom() !== i"
                    (dragover)="$event.preventDefault(); dragOver.set(i)" (dragleave)="dragOver.set(null)" (drop)="$event.preventDefault(); drop(i)">
                    <div class="grip" draggable="true" tabindex="0" [attr.data-photo]="p.media.id"
                      [attr.aria-label]="'Zdjęcie ' + (i + 1) + ' z ' + photos().length + (p.name ? ': ' + p.name : '') + '. Strzałki w lewo i w prawo zmieniają kolejność'"
                      (dragstart)="dragStart(i, $event)" (dragend)="dragFrom.set(null); dragOver.set(null)"
                      (keydown.arrowleft)="$event.preventDefault(); shift(p, -1)" (keydown.arrowright)="$event.preventDefault(); shift(p, 1)">
                      <r-thumb [tone]="tone(i)" [placeholder]="p.name" [src]="p.media.url || null" [alt]="p.alt" [label]="i === 0 && photos().length > 1 ? 'Miniatura' : null" ratio="1" radius="var(--radius-md)" />
                    </div>
                    <button type="button" class="r-btn icon ghost sm" (click)="removePhoto(p)" [attr.aria-label]="'Usuń zdjęcie ' + (i + 1) + (p.name ? ': ' + p.name : '')"><r-icon name="trash" [size]="16" /></button>
                    <label class="r-input" style="margin-top:6px;min-height:40px"><span class="sr-only">Tekst alternatywny zdjęcia {{ i + 1 }}</span><input [(ngModel)]="p.alt" [name]="'alt' + i" placeholder="Opis zdjęcia" (blur)="saveAlt(p)" /></label>
                  </div>
                }
                @if (photos().length < 8) {
                  <label class="r-opt dashed" style="min-height:76px;cursor:pointer"><r-icon name="image" [size]="28" /><span class="t-cap" style="color:var(--ink)">Dodaj zdjęcie</span><input type="file" accept="image/*" multiple class="sr-only" (change)="addPhotos($event)" /></label>
                }
              </div>

              <div class="r-card" style="margin-top:14px"><b>Wskazówki</b><div class="t-cap">Nagraj produkt w świetle dziennym · pokaż stan i akcesoria · dodaj napisy.</div></div>
              <div class="r-field" style="margin-top:14px">
                <label class="r-label" for="captions">Napisy do filmu</label>
                <div class="r-input area" [class.invalid]="captionsMissing()"><textarea id="captions" name="captions" [(ngModel)]="captions" placeholder="Dodaj napisy (wymagane przed publikacją filmu)"></textarea></div>
                @if (captionsMissing()) { <p class="r-error">Film wymaga napisów przed publikacją.</p> }
              </div>
            }
            @case (2) {
              <div class="r-seg" role="radiogroup" aria-label="Typ oferty" style="margin:14px 0">
                <button type="button" role="radio" [class.on]="type() === 'PRODUCT'" [attr.aria-checked]="type() === 'PRODUCT'" (click)="type.set('PRODUCT')">Produkt</button>
                <button type="button" role="radio" [class.on]="type() === 'SERVICE'" [attr.aria-checked]="type() === 'SERVICE'" (click)="type.set('SERVICE')">Usługa</button>
              </div>
              <div class="r-field">
                <label class="r-label" for="title">Tytuł</label>
                <div class="r-input"><input id="title" name="title" maxlength="70" [ngModel]="title()" (ngModelChange)="title.set($event)" /><span class="t-cap" aria-live="polite">{{ title().length }}/70</span></div>
              </div>
              <div class="r-field">
                <label class="r-label" for="cat">Kategoria</label>
                <div class="r-input"><select id="cat" name="cat" [ngModel]="categoryId()" (ngModelChange)="categoryId.set($event)">
                  <option value="">Wybierz kategorię</option>
                  @for (c of categories.value() ?? []; track c.id) {
                    <option [value]="c.id">{{ c.name }}</option>
                    @for (s of c.children ?? []; track s.id) { <option [value]="s.id">{{ c.name }} › {{ s.name }}</option> }
                  }
                </select></div>
              </div>
              @for (a of attributes.value() ?? []; track a.key) {
                <div class="r-field">
                  <label class="r-label" [for]="'attr-' + a.key">{{ a.label }}@if (a.required) { * }</label>
                  <div class="r-input">
                    @if (a.type === 'select') {
                      <select [id]="'attr-' + a.key" [name]="a.key" [(ngModel)]="params[a.label]"><option value="">—</option>@for (o of a.options ?? []; track o) { <option [value]="o">{{ o }}</option> }</select>
                    } @else {
                      <input [id]="'attr-' + a.key" [name]="a.key" [(ngModel)]="params[a.label]" />
                    }
                  </div>
                </div>
              }
              @if (type() === 'PRODUCT') {
                <div class="g2">
                  <div class="r-field"><label class="r-label" for="price">Cena</label><div class="r-input"><input id="price" name="price" inputmode="decimal" [ngModel]="priceText()" (ngModelChange)="priceText.set($event)" placeholder="389,00" /> zł</div></div>
                  <div class="r-field"><label class="r-label" for="stock">Liczba sztuk</label><div class="r-input"><input id="stock" name="stock" type="number" min="0" [(ngModel)]="stock" /></div></div>
                </div>
                <fieldset class="r-field" style="border:0;margin:0 0 14px;padding:0">
                  <legend class="r-label">Stan</legend>
                  <div class="row wrap-row">
                    @for (c of conditions; track c) {
                      <button type="button" class="r-chip" [class.sel]="condition() === c" [class.out]="condition() !== c" [attr.aria-pressed]="condition() === c" (click)="condition.set(c)">@if (condition() === c) { <r-icon name="check" [size]="16" /> }{{ c }}</button>
                    }
                  </div>
                </fieldset>
              } @else {
                <div class="g2">
                  <div class="r-field"><label class="r-label" for="pfrom">Cena od</label><div class="r-input"><input id="pfrom" name="pfrom" inputmode="decimal" [ngModel]="priceText()" (ngModelChange)="priceText.set($event)" placeholder="35" /> zł</div></div>
                  <div class="r-field"><label class="r-label" for="unit">Jednostka</label><div class="r-input"><select id="unit" name="unit" [ngModel]="unit()" (ngModelChange)="unit.set($event)"><option value="m²">za m²</option><option value="godz.">za godzinę</option><option value="wizyta">za wizytę</option><option value="usługa">za usługę</option></select></div></div>
                </div>
                <div class="r-field"><label class="r-label" for="area">Obszar działania</label><div class="r-input"><input id="area" name="area" [(ngModel)]="area" placeholder="np. Warszawa i okolice do 40 km" /></div></div>
                <div class="g2">
                  <div class="r-field"><label class="r-label" for="dur">Czas trwania (min)</label><div class="r-input"><input id="dur" name="dur" type="number" min="15" step="15" [(ngModel)]="durationMin" /></div></div>
                  <div class="r-field"><label class="r-label" for="dep">Zaliczka (%)</label><div class="r-input"><input id="dep" name="dep" type="number" min="0" max="100" [(ngModel)]="depositPercent" /></div></div>
                </div>
                <p class="t-cap" style="margin-bottom:12px">Godziny dostępności ustawisz w Panelu → Rezerwacje po zapisaniu oferty.</p>
              }
              <div class="r-field"><label class="r-label" for="desc">Opis</label><div class="r-input area"><textarea id="desc" name="desc" [ngModel]="description()" (ngModelChange)="description.set($event)" placeholder="Opisz stan, wyposażenie i dostawę…"></textarea></div></div>
            }
            @case (3) {
              <h2 class="t-h2" style="margin:8px 0">Publikacja</h2>
              @if (quality.value(); as q) {
                <div class="r-card"><b>Jakość oferty: {{ q.level }}</b><ul class="t-cap" style="margin:4px 0 0;padding-left:18px">@for (h of q.hints; track h) { <li>{{ h }}</li> }</ul></div>
              }
              <dl class="kv" style="margin-top:12px">
                <dt>Typ</dt><dd>{{ type() === 'SERVICE' ? 'Usługa' : 'Produkt' }}</dd>
                <dt>Cena</dt><dd>{{ previewCard().price.amount ? priceLabel() : '—' }}</dd>
                <dt>Film</dt><dd>{{ video()?.title ?? 'Brak' }}</dd>
                <dt>Zdjęcia</dt><dd>{{ photos().length }}</dd>
              </dl>
            }
          }

          <div class="sticky-cta">
            @if (step() > 1) { <button type="button" class="r-btn ghost" (click)="back()">Wstecz</button> }
            <button type="button" class="r-btn ghost only-web" (click)="saveDraft()" [disabled]="busy()">{{ live() ? 'Zapisz zmiany' : 'Zapisz szkic' }}</button>
            @if (step() < 3) {
              <button type="button" class="r-btn grow" (click)="next()" [disabled]="busy()">Dalej</button>
            } @else {
              <button type="button" class="r-btn grow" (click)="publish()" [disabled]="busy() || !canPublish()">Opublikuj</button>
            }
          </div>
        </div>

        <aside class="preview only-web" aria-label="Podgląd">
          <div class="t-over" style="margin-bottom:10px">Tak zobaczą Twoją ofertę</div>
          <r-offer-tile [offer]="previewCard()" />
        </aside>
      </div>
    </div>
  `,
})
export class OfferWizardPage {
  /** Edycja istniejącej oferty: /sprzedawca/oferta/:id/edycja. */
  readonly id = input<string | undefined>(undefined);
  private readonly api = inject(Apis);
  private readonly auth = inject(AuthStore);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);

  protected readonly conditions = CONDITIONS;
  protected readonly paths: { id: VideoPath; label: string; hint: string }[] = [
    { id: 'tiktok', label: 'Wybierz z konta TikTok', hint: 'Filmy z połączonego konta' },
    { id: 'link', label: 'Wklej link do filmu', hint: 'Bez łączenia konta (osadzenie przez oEmbed)' },
    { id: 'record', label: 'Nagraj i opublikuj na TikTok', hint: 'Wymaga zatwierdzenia aplikacji przez TikTok' },
  ];

  protected readonly step = signal<1 | 2 | 3>(1);
  protected readonly busy = signal(false);
  protected readonly draftId = signal<string | null>(null);
  protected readonly videoKind = signal<'long' | 'short'>('long');
  protected readonly videoPath = signal<VideoPath>('link');
  protected readonly video = signal<Video | null>(null);
  protected readonly photos = signal<Photo[]>([]);
  protected readonly dragFrom = signal<number | null>(null);
  protected readonly dragOver = signal<number | null>(null);
  protected readonly moved = signal('');
  protected readonly type = signal<OfferType>('PRODUCT');
  protected readonly title = signal('');
  protected readonly categoryId = signal('');
  protected readonly priceText = signal('');
  protected readonly condition = signal<OfferCondition>('Nowy');
  protected readonly description = signal('');
  protected readonly unit = signal('m²');
  protected link = '';
  protected captions = '';
  protected stock = 1;
  protected area = '';
  protected durationMin = 60;
  protected depositPercent = 20;
  protected params: Record<string, string> = {};

  protected readonly categories = apiResource({ stream: () => this.api.catalog.listCategories() });
  protected readonly attributes = apiResource({ params: () => this.categoryId() || undefined, stream: ({ params }) => this.api.catalog.getAttributes(params) });
  protected readonly connection = apiResource({ stream: () => this.api.tiktok.getConnection() });
  protected readonly tiktokVideos = apiResource({ params: () => (this.videoPath() === 'tiktok' && this.connection.value()?.connected ? true : undefined), stream: () => this.api.tiktok.listMyVideos() });
  protected readonly quality = apiResource({ params: () => (this.step() === 3 ? this.draftId() ?? undefined : undefined), stream: ({ params }) => this.api.catalog.getQualityScore(params) });
  private readonly existing = apiResource({ params: () => this.id(), stream: ({ params }) => this.api.catalog.getOffer(params) });
  /** Opublikowana albo wstrzymana oferta: zapis od razu zmienia jej publiczną wersję, więc nie nazywamy go szkicem. */
  protected readonly live = computed(() => !!this.existing.value() && this.existing.value()!.status !== 'DRAFT');
  private readonly existingVideo = apiResource({ params: () => this.id(), stream: ({ params }) => this.api.tiktok.getVideoForOffer(params) });
  private readonly channel = apiResource({ params: () => this.auth.user()?.channelId ?? undefined, stream: ({ params }) => this.api.channel.getChannel(params) });

  /** Ustawiane przy próbie publikacji filmu bez napisów. */
  protected readonly captionsMissing = signal(false);
  protected readonly canPublish = computed(() => !!this.title().trim() && (parseZloty(this.priceText()) ?? 0) > 0);
  protected readonly priceLabel = computed(() => {
    const amount = parseZloty(this.priceText()) ?? 0;
    return this.type() === 'SERVICE' ? `od ${formatMoney(pln(amount), { decimals: false })}/${this.unit()}` : formatMoney(pln(amount));
  });

  protected readonly previewCard = computed<OfferCard>(() => {
    const c = this.channel.value();
    return {
      id: this.draftId() ?? 'podglad', type: this.type(), title: this.title() || 'Tytuł oferty', price: pln(parseZloty(this.priceText()) ?? 0),
      priceUnit: this.type() === 'SERVICE' ? this.unit() : null, condition: this.type() === 'PRODUCT' ? this.condition() : null, thumbnailUrl: null, tone: 1,
      placeholder: this.title().split(' ')[0] || 'Podgląd', videoDurationSec: this.video()?.durationSec ?? null,
      channel: { id: c?.id ?? '', handle: c?.handle ?? '', name: c?.name ?? this.auth.user()?.displayName ?? 'Twój kanał', verified: c?.verified ?? false },
      rating: c?.rating ?? { average: 0, count: 0 }, location: 'Twoja lokalizacja', nextSlot: null,
    };
  });

  constructor() {
    effect(() => {
      const o = this.existing.value();
      if (!o) return;
      this.draftId.set(o.id);
      this.type.set(o.type);
      this.title.set(o.title);
      this.categoryId.set(o.categoryId);
      this.priceText.set(String(o.price.amount / 100).replace('.', ','));
      if (o.condition) this.condition.set(o.condition);
      this.description.set(o.description);
      this.stock = o.stock ?? 1;
      if (o.service) {
        this.unit.set(o.service.unit);
        this.area = o.service.area;
        this.durationMin = o.service.durationMin;
        this.depositPercent = o.service.depositPercent;
      }
      this.params = Object.fromEntries(o.params.map((p) => [p.label, p.value]));
      this.photos.set(o.photoMediaIds.map((id, i) => ({
        media: { id, purpose: 'OFFER_PHOTO', status: 'READY', url: o.photoUrls[i] ?? '', variants: {}, altText: null },
        name: '',
        alt: '',
      })));
    });
    effect(() => this.video.set(this.existingVideo.value() ?? this.video()));
  }

  /** Zapis szkicu: pierwszy raz POST /offers, potem PATCH; dla usług także PUT /service-details; media PUT /media. */
  private persist(): Observable<Offer> {
    const price = pln(parseZloty(this.priceText()) ?? 0);
    const body = {
      type: this.type(), title: this.title().trim(), categoryId: this.categoryId() || undefined, price,
      condition: this.type() === 'PRODUCT' ? this.condition() : undefined, description: this.description(),
      params: Object.entries(this.params).filter(([, v]) => v).map(([label, value]) => ({ label, value })),
    };
    const id = this.draftId();
    const save = id ? this.api.catalog.updateOffer(id, body) : this.api.catalog.createOffer(body);
    return save.pipe(
      tap((o) => this.draftId.set(o.id)),
      switchMap((o) =>
        forkJoin([
          this.api.catalog.setMedia(o.id, { photoMediaIds: this.photos().map((p) => p.media.id), videoId: this.video()?.id ?? null }),
          this.type() === 'SERVICE'
            ? this.api.catalog.setServiceDetails(o.id, { priceFrom: price, unit: this.unit(), area: this.area, durationMin: Number(this.durationMin), depositPercent: Number(this.depositPercent) })
            : of(o),
          this.type() === 'PRODUCT' && id ? this.api.catalog.updateStock(o.id, Number(this.stock)) : of(null),
        ]).pipe(switchMap(() => of(o))),
      ),
    );
  }

  protected tone(i: number): 1 | 2 | 3 | 4 {
    return ((i % 4) + 1) as 1 | 2 | 3 | 4;
  }

  protected back(): void {
    this.step.set(this.step() === 3 ? 2 : 1);
  }

  protected saveDraft(): void {
    this.busy.set(true);
    this.persist().subscribe({ next: () => (this.busy.set(false), this.toast.show(this.live() ? 'Zmiany zapisane' : 'Szkic zapisany')), error: (e) => (this.busy.set(false), this.toast.error(e)) });
  }

  protected next(): void {
    if (this.step() === 2 && !this.title().trim()) {
      this.toast.show('Uzupełnij tytuł oferty', 'info');
      return;
    }
    this.busy.set(true);
    this.persist().subscribe({
      next: () => {
        this.busy.set(false);
        this.step.set((this.step() + 1) as 2 | 3);
      },
      error: (e) => (this.busy.set(false), this.toast.error(e)),
    });
  }

  protected publish(): void {
    if (this.video() && !this.video()!.captions && !this.captions.trim()) {
      this.captionsMissing.set(true);
      this.step.set(1);
      this.toast.show('Dodaj napisy do filmu przed publikacją', 'info');
      return;
    }
    this.captionsMissing.set(false);
    this.busy.set(true);
    this.persist()
      .pipe(switchMap((o) => this.api.catalog.publish(o.id)))
      .subscribe({
        next: (o) => {
          this.busy.set(false);
          this.toast.show('Oferta opublikowana');
          void this.router.navigate(['/oferta', o.id]);
        },
        error: (e) => (this.busy.set(false), this.toast.error(e)),
      });
  }

  protected addPhotos(event: Event): void {
    const files = Array.from((event.target as HTMLInputElement).files ?? []).slice(0, 8 - this.photos().length);
    // Po kolei, żeby zdjęcia ułożyły się w kolejności wyboru; błąd jednego pliku nie zatrzymuje pozostałych.
    from(files)
      .pipe(concatMap((file) => this.api.media.upload(file, 'OFFER_PHOTO').pipe(
        tap((media) => this.photos.update((p) => [...p, { media, name: file.name, alt: '' }])),
        catchError((e) => (this.toast.error(e), EMPTY)),
      )))
      .subscribe();
  }

  protected saveAlt(p: Photo): void {
    if (p.alt.trim()) this.api.media.updateMedia(p.media.id, p.alt.trim()).subscribe({ error: (e) => this.toast.error(e) });
  }

  protected dragStart(i: number, event: DragEvent): void {
    this.dragFrom.set(i);
    if (event.dataTransfer) {
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('text/plain', String(i));
    }
  }

  protected drop(to: number): void {
    const from = this.dragFrom();
    this.dragFrom.set(null);
    this.dragOver.set(null);
    if (from !== null) this.move(from, to);
  }

  /**
   * Klawiatura: strzałka przesuwa zdjęcie o jedno miejsce i zostawia na nim fokus. Pozycję liczymy z bieżącej listy,
   * bo przy autopowtarzaniu kolejne naciśnięcie przychodzi, zanim szablon się przerysuje.
   */
  protected shift(p: Photo, by: -1 | 1): void {
    const i = this.photos().indexOf(p);
    if (i < 0 || !this.move(i, i + by)) return;
    afterNextRender(() => this.host.nativeElement.querySelector<HTMLElement>(`[data-photo="${p.media.id}"]`)?.focus(), { injector: this.injector });
  }

  /** Nowa kolejność trafia do oferty przy najbliższym zapisie (PUT /media). */
  private move(from: number, to: number): boolean {
    const list = this.photos();
    if (from === to || to < 0 || to >= list.length) return false;
    this.photos.set(moveItem(list, from, to));
    const name = list[from].name;
    this.moved.set(`Zdjęcie${name ? ' ' + name : ''} jest teraz na miejscu ${to + 1} z ${list.length}`);
    return true;
  }

  /** Zdjęcie znika z oferty przy najbliższym zapisie (PUT /media). Pliku nie kasujemy od razu, bo do zapisu oferta nadal go pokazuje. */
  protected removePhoto(p: Photo): void {
    this.photos.update((list) => list.filter((x) => x !== p));
  }

  private ensureDraft(): Observable<string> {
    return this.draftId() ? of(this.draftId()!) : this.persist().pipe(switchMap((o) => of(o.id)));
  }

  protected attach(externalVideoId: string): void {
    this.ensureDraft()
      .pipe(switchMap((offerId) => this.api.tiktok.attachVideoToOffer(externalVideoId, offerId)))
      .subscribe({ next: (v) => (this.video.set(v), this.toast.show('Film dodany do oferty')), error: (e) => this.toast.error(e) });
  }

  protected addLink(): void {
    this.ensureDraft()
      .pipe(switchMap((offerId) => this.api.tiktok.addVideoByLink(this.link.trim(), offerId)))
      .subscribe({ next: (v) => (this.video.set(v), (this.link = ''), this.toast.show('Film dodany z linku')), error: (e) => this.toast.error(e) });
  }

  protected publishToTiktok(): void {
    this.api.tiktok
      .createPost({ offerId: this.draftId()!, title: this.title() || 'Film oferty' })
      .pipe(switchMap((p) => this.api.tiktok.getPostStatus(p.publishId)))
      .subscribe({
        next: (p) => this.toast.show(p.status === 'PRIVATE_ONLY' ? 'Wysłano na TikTok jako post prywatny (aplikacja przed audytem)' : `Status publikacji: ${p.status}`, 'info'),
        error: (e) => this.toast.error(e),
      });
  }
}
