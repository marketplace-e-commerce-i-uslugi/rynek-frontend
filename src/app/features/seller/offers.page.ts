import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { apiResource } from '../../core/api/api-resource';
import { Apis } from '../../core/api/apis';
import { cursorPager } from '../../core/api/cursor-pager';
import type { MyOffer, OfferStatus } from '../../core/api/models';
import { CompactPipe, MoneyPipe, PriceFromPipe } from '../../core/format/format.pipes';
import { ConfirmService } from '../../core/confirm.service';
import { ToastService } from '../../core/toast.service';
import { Icon } from '../../ui/icon';
import { LoadMore } from '../../ui/load-more';
import { Sheet } from '../../ui/sheet';
import { StateView } from '../../ui/state-view';
import { Thumb } from '../../ui/thumb';

const STATUS_LABEL: Record<OfferStatus, string> = { PUBLISHED: 'Aktywna', DRAFT: 'Szkic', PAUSED: 'Wstrzymana' };

/** Moje oferty: catalog /offers/mine?status=, /publish, /unpublish, /duplicate, DELETE, PATCH /stock. */
@Component({
  selector: 'r-seller-offers-page',
  imports: [FormsModule, RouterLink, Icon, LoadMore, Thumb, Sheet, StateView, MoneyPipe, PriceFromPipe, CompactPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .o { display: grid; grid-template-columns: 96px minmax(0, 1fr); gap: 12px; padding: 12px 0; border-bottom: 1px solid var(--line); }
    .acts { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 8px; }
  `,
  template: `
    <div class="page">
      <div class="row" style="margin-bottom:12px"><h1 class="t-h1 grow">Oferty</h1><a class="r-btn sm accent" routerLink="/sprzedawca/oferta/nowa"><r-icon name="plus" [size]="20" />Dodaj ofertę</a></div>
      <div class="r-chips" role="radiogroup" aria-label="Status ofert" style="margin-bottom:8px">
        @for (s of statuses; track s.label) { <button type="button" class="r-chip" role="radio" [class.on]="status() === s.value" [attr.aria-checked]="status() === s.value" (click)="status.set(s.value)">{{ s.label }}</button> }
      </div>
      <r-state [res]="offers" emptyTitle="Brak ofert w tym statusie" emptyIcon="box">
        @for (o of pager.items(); track o.id) {
          <article class="o">
            <r-thumb [tone]="o.tone" [placeholder]="o.title" [src]="o.thumbnailUrl ?? null" ratio="1" radius="var(--radius-md)" />
            <div>
              <div class="row"><a class="r-title grow" [routerLink]="['/oferta', o.id]">{{ o.title }}</a><span class="r-status" [class.ok]="o.status === 'PUBLISHED'" [class.warn]="o.status !== 'PUBLISHED'">{{ label(o.status) }}</span>@if (o.blocked) { <span class="r-status warn">Zablokowana przez moderatora</span> }</div>
              <div class="r-meta">{{ o.type === 'SERVICE' ? (o.price | priceFrom: o.priceUnit) : (o.price | money) }} · {{ viewsOf(o.id) | compact }} wyświetleń (30 dni) @if (o.type === 'PRODUCT') { · stan: {{ o.stock === null || o.stock === undefined ? 'bez limitu' : o.stock + ' szt.' }} }</div>
              <div class="acts">
                <a class="r-btn sm ghost" [routerLink]="['/sprzedawca/oferta', o.id, 'edycja']"><r-icon name="edit" [size]="16" />Edytuj</a>
                @if (o.status === 'PUBLISHED') { <button type="button" class="r-btn sm ghost" (click)="unpublish(o)">Wstrzymaj</button> } @else { <button type="button" class="r-btn sm" [disabled]="o.blocked" [attr.title]="o.blocked ? 'Ofertę zablokował moderator, więc nie można jej opublikować.' : null" (click)="publish(o)">Opublikuj</button> }
                @if (o.type === 'PRODUCT') { <button type="button" class="r-btn sm ghost" (click)="stockFor.set(o); stock = o.stock ?? 0">Stan magazynu</button> }
                @if (o.type === 'SERVICE') { <a class="r-btn sm ghost" routerLink="/sprzedawca/rezerwacje" [queryParams]="{ usluga: o.id }">Dostępność</a> }
                <a class="r-btn sm ghost" routerLink="/sprzedawca/statystyki" [queryParams]="{ oferta: o.id }"><r-icon name="chart" [size]="16" />Statystyki</a>
                <button type="button" class="r-btn sm ghost" (click)="duplicate(o)">Duplikuj</button>
                <button type="button" class="r-btn sm danger" (click)="remove(o)" [attr.aria-label]="'Usuń ofertę ' + o.title"><r-icon name="trash" [size]="16" /></button>
              </div>
            </div>
          </article>
        }
        <r-load-more [visible]="pager.hasMore()" [loading]="pager.loading()" [failed]="pager.failed()" (more)="pager.loadMore()" />
      </r-state>
    </div>
    @if (stockFor(); as o) {
      <r-sheet title="Stan magazynu" (closed)="stockFor.set(null)">
        <p class="t-cap">{{ o.title }}</p>
        <label class="r-label" for="stock" style="margin-top:8px">Liczba sztuk</label>
        <div class="r-input"><input id="stock" name="stock" type="number" min="0" [(ngModel)]="stock" /></div>
        <button type="button" class="r-btn block" style="margin-top:12px" (click)="saveStock(o)">Zapisz</button>
      </r-sheet>
    }
  `,
})
export class SellerOffersPage {
  private readonly api = inject(Apis);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  private readonly confirm = inject(ConfirmService);
  protected readonly statuses: { label: string; value: OfferStatus | null }[] = [{ label: 'Wszystkie', value: null }, { label: 'Aktywne', value: 'PUBLISHED' }, { label: 'Szkice', value: 'DRAFT' }, { label: 'Wstrzymane', value: 'PAUSED' }];
  protected readonly status = signal<OfferStatus | null>(null);
  protected readonly stockFor = signal<MyOffer | null>(null);
  protected stock = 0;
  /** Wyświetlenia z ostatnich 30 dni (analytics); lista ofert z catalog ich nie niesie. */
  private readonly topViews = apiResource({ stream: () => this.api.analytics.getTopOffers('30d') });
  protected viewsOf(offerId: string): number {
    return this.topViews.value()?.find((t) => t.offerId === offerId)?.views ?? 0;
  }

  protected readonly offers = apiResource({ params: () => ({ status: this.status() }), stream: ({ params }) => this.api.catalog.listMyOffers(params.status ?? undefined) });
  protected readonly pager = cursorPager(() => this.offers.value(), (cursor) => this.api.catalog.listMyOffers(this.status() ?? undefined, cursor), (o) => o.id);

  protected label(s: OfferStatus): string {
    return STATUS_LABEL[s];
  }

  private done(text: string) {
    return { next: () => (this.toast.show(text), this.offers.reload()), error: (e: unknown) => this.toast.error(e) };
  }

  protected publish(o: MyOffer): void {
    this.api.catalog.publish(o.id).subscribe(this.done('Oferta opublikowana'));
  }

  protected unpublish(o: MyOffer): void {
    this.api.catalog.unpublish(o.id).subscribe(this.done('Oferta wstrzymana'));
  }

  protected duplicate(o: MyOffer): void {
    this.api.catalog.duplicate(o.id).subscribe({ next: (copy) => (this.toast.show('Kopia zapisana jako szkic'), void this.router.navigate(['/sprzedawca/oferta', copy.id, 'edycja'])), error: (e) => this.toast.error(e) });
  }

  protected async remove(o: MyOffer): Promise<void> {
    const ok = await this.confirm.ask({ title: 'Usunąć ofertę?', message: `„${o.title}” zniknie z kanału i wyników. Tego nie da się cofnąć.`, confirm: 'Usuń', danger: true });
    if (ok) this.api.catalog.deleteOffer(o.id).subscribe(this.done('Oferta usunięta'));
  }

  protected saveStock(o: MyOffer): void {
    this.api.catalog.updateStock(o.id, Number(this.stock)).subscribe({ next: () => (this.stockFor.set(null), this.toast.show('Stan zapisany'), this.offers.reload()), error: (e) => this.toast.error(e) });
  }
}
