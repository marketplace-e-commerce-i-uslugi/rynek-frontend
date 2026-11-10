import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { apiResource } from '../../core/api/api-resource';
import { Apis } from '../../core/api/apis';
import type { Address, AddressInput } from '../../core/api/models';
import { ConfirmService } from '../../core/confirm.service';
import { describeError } from '../../core/http/api-error';
import { ToastService } from '../../core/toast.service';
import { Icon } from '../../ui/icon';
import { PageHeader } from '../../ui/page-header';
import { Sheet } from '../../ui/sheet';
import { StateView } from '../../ui/state-view';

const EMPTY: AddressInput = { label: '', fullName: '', phone: '', street: '', postalCode: '', city: '' };

/** Adresy: identity GET/POST /users/me/addresses, PATCH/DELETE /users/me/addresses/{id}. */
@Component({
  selector: 'r-addresses-page',
  imports: [FormsModule, Icon, PageHeader, StateView, Sheet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page narrow">
      <r-page-header title="Adresy" [large]="true"><button type="button" class="r-btn sm" (click)="edit(null)"><r-icon name="plus" [size]="16" />Dodaj adres</button></r-page-header>
      <r-state [res]="addresses" emptyTitle="Brak adresów" emptyIcon="pin">
        @for (a of addresses.value() ?? []; track a.id) {
          <div class="r-card" style="margin-bottom:10px">
            <div class="row"><b class="grow">{{ a.label || 'Adres' }}</b>@if (a.isDefault) { <span class="r-status ok">Domyślny</span> }</div>
            <p>{{ a.fullName }} · {{ a.phone }}<br />{{ a.street }}, {{ a.postalCode }} {{ a.city }}</p>
            <div class="row" style="margin-top:8px">
              <button type="button" class="r-btn sm ghost" (click)="edit(a)"><r-icon name="edit" [size]="16" />Edytuj</button>
              @if (!a.isDefault) { <button type="button" class="r-btn sm ghost" (click)="makeDefault(a)">Ustaw jako domyślny</button> }
              <button type="button" class="r-btn sm danger" (click)="remove(a)"><r-icon name="trash" [size]="16" />Usuń</button>
            </div>
          </div>
        }
      </r-state>
    </div>
    @if (editing()) {
      <r-sheet [title]="editId ? 'Edytuj adres' : 'Nowy adres'" (closed)="editing.set(false)">
        <form (ngSubmit)="save()">
          <label class="r-field" style="display:block"><span class="r-label">Nazwa (np. Dom, Praca)</span><span class="r-input"><input name="label" [(ngModel)]="draft.label" /></span></label>
          <div class="g2">
            <label class="r-field"><span class="r-label">Imię i nazwisko</span><span class="r-input"><input name="fn" autocomplete="name" required [(ngModel)]="draft.fullName" /></span></label>
            <label class="r-field"><span class="r-label">Telefon</span><span class="r-input"><input name="ph" autocomplete="tel" required [(ngModel)]="draft.phone" /></span></label>
          </div>
          <label class="r-field" style="display:block"><span class="r-label">Ulica i numer</span><span class="r-input"><input name="st" autocomplete="street-address" required [(ngModel)]="draft.street" /></span></label>
          <div class="g2">
            <label class="r-field"><span class="r-label">Kod pocztowy</span><span class="r-input"><input name="pc" autocomplete="postal-code" required [(ngModel)]="draft.postalCode" /></span></label>
            <label class="r-field"><span class="r-label">Miejscowość</span><span class="r-input"><input name="ci" autocomplete="address-level2" required [(ngModel)]="draft.city" /></span></label>
          </div>
          @if (formError()) { <p class="t-cap dangerc" role="alert" style="margin:8px 0 0">{{ formError() }}</p> }
          <button type="submit" class="r-btn block">Zapisz</button>
        </form>
      </r-sheet>
    }
  `,
})
export class AddressesPage {
  private readonly api = inject(Apis);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmService);
  /** Błąd zapisu zostaje pod formularzem, aż użytkownik go poprawi (powiadomienie znika po kilku sekundach). */
  protected readonly formError = signal<string | null>(null);
  protected readonly addresses = apiResource({ stream: () => this.api.identity.listAddresses() });
  protected readonly editing = signal(false);
  protected editId: string | null = null;
  protected draft: AddressInput = { ...EMPTY };

  protected edit(a: Address | null): void {
    this.editId = a?.id ?? null;
    this.draft = a ? { label: a.label, fullName: a.fullName, phone: a.phone, street: a.street, postalCode: a.postalCode, city: a.city } : { ...EMPTY };
    this.formError.set(null);
    this.editing.set(true);
  }

  protected save(): void {
    const call = this.editId ? this.api.identity.updateAddress(this.editId, this.draft) : this.api.identity.createAddress(this.draft);
    call.subscribe({ next: () => (this.editing.set(false), this.toast.show('Adres zapisany'), this.addresses.reload()), error: (e) => this.formError.set(describeError(e).detail) });
  }

  protected makeDefault(a: Address): void {
    this.api.identity.updateAddress(a.id, { isDefault: true }).subscribe({ next: () => this.addresses.reload(), error: (e) => this.toast.error(e) });
  }

  protected async remove(a: Address): Promise<void> {
    const ok = await this.confirm.ask({ title: 'Usunąć adres?', message: `${a.street}, ${a.postalCode} ${a.city}`, confirm: 'Usuń adres', danger: true });
    if (!ok) return;
    this.api.identity.deleteAddress(a.id).subscribe({ next: () => (this.toast.show('Adres usunięty'), this.addresses.reload()), error: (e) => this.toast.error(e) });
  }
}
