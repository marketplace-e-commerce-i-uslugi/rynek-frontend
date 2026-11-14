import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { apiResource } from '../../core/api/api-resource';
import { Apis } from '../../core/api/apis';
import { cursorPager } from '../../core/api/cursor-pager';
import { CartStore } from '../../core/stores/cart.store';
import { ToastService } from '../../core/toast.service';
import { Icon } from '../../ui/icon';
import { LoadMore } from '../../ui/load-more';
import { OfferTile } from '../../ui/offer-tile';
import { PageHeader } from '../../ui/page-header';
import { StateView } from '../../ui/state-view';

/** Zapisane oferty: identity /users/me/saved (+ usuń), aktualne ceny wsadowo z catalog /offers/batch. */
@Component({
  selector: 'r-saved-page',
  imports: [RouterLink, Icon, LoadMore, OfferTile, PageHeader, StateView],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <r-page-header title="Zapisane" [large]="true" />
      <r-state [res]="saved" skeleton="grid" emptyTitle="Nic jeszcze nie zapisałeś" emptyText="Kliknij serce na karcie oferty, aby do niej wrócić." emptyIcon="heart">
        <a empty routerLink="/" class="r-btn" style="margin-top:8px">Przeglądaj oferty</a>
        <div class="feed-grid">
          @for (o of fresh(); track o.id) {
            <div>
              <r-offer-tile [offer]="o" />
              <div class="row" style="margin-top:8px">
                @if (o.type === 'PRODUCT') { <button type="button" class="r-btn sm secondary grow" (click)="cart.add(o.id)">Dodaj do koszyka</button> }
                <button type="button" class="r-btn sm ghost" (click)="remove(o.id)" [attr.aria-label]="'Usuń z zapisanych: ' + o.title"><r-icon name="trash" [size]="16" /></button>
              </div>
            </div>
          }
        </div>
        <r-load-more [visible]="pager.hasMore()" [loading]="pager.loading()" [failed]="pager.failed()" (more)="pager.loadMore()" />
      </r-state>
    </div>
  `,
})
export class SavedPage {
  private readonly api = inject(Apis);
  private readonly toast = inject(ToastService);
  protected readonly cart = inject(CartStore);
  protected readonly saved = apiResource({ stream: () => this.api.identity.listSavedOffers() });
  protected readonly pager = cursorPager(() => this.saved.value(), (cursor) => this.api.identity.listSavedOffers(cursor), (o) => o.id);
  private readonly ids = computed(() => this.pager.items().map((o) => o.id));
  private readonly batch = apiResource({ params: () => (this.ids().length ? this.ids() : undefined), stream: ({ params }) => this.api.catalog.getOffersBatch(params) });
  /** Ceny i dostępność z catalog-service mają pierwszeństwo przed kopią zapisaną w identity. */
  protected readonly fresh = computed(() => {
    const byId = new Map((this.batch.value() ?? []).map((o) => [o.id, o]));
    return this.pager.items().map((o) => byId.get(o.id) ?? o);
  });

  protected remove(id: string): void {
    this.api.identity.unsaveOffer(id).subscribe({ next: () => (this.toast.show('Usunięto z zapisanych'), this.saved.reload()), error: (e) => this.toast.error(e) });
  }
}
