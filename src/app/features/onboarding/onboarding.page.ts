import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { debounceTime, distinctUntilChanged, of, Subject, switchMap } from 'rxjs';
import { toSignal } from '@angular/core/rxjs-interop';
import { apiResource } from '../../core/api/api-resource';
import { Apis } from '../../core/api/apis';
import type { Role } from '../../core/api/models';
import { AuthStore } from '../../core/auth/auth.store';
import { ToastService } from '../../core/toast.service';
import { Icon, IconName } from '../../ui/icon';

interface RoleOption {
  role: Role;
  label: string;
  hint: string;
  icon: IconName;
}

/**
 * Screen01 Onboarding w dwóch krokach: rola (może być kilka) → zainteresowania + lokalizacja.
 * identity: PUT /users/me/roles, PUT /users/me/preferences; catalog: GET /categories; search: GET /search/locations.
 * Karty-opcje mają min. 56 px, a wybór jest oznaczony także wskaźnikiem (nie tylko kolorem).
 */
@Component({
  selector: 'r-onboarding-page',
  imports: [FormsModule, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .opts { display: grid; gap: 10px; }
    @media (min-width: 800px) { .opts { grid-template-columns: repeat(3, 1fr); } .opts .r-opt { flex-direction: column; align-items: flex-start; padding: 16px; } }
    .sugg { list-style: none; margin: 4px 0 0; padding: 0; border: 1px solid var(--line); border-radius: var(--radius-md); background: var(--surface-raised); }
    .sugg button { display: block; width: 100%; text-align: left; min-height: 44px; padding: 0 14px; border: 0; background: none; cursor: pointer; color: var(--ink); }
    .sugg button:hover { background: var(--surface-muted); }
  `,
  template: `
    <div class="page medium" style="padding-top:16px">
      <div class="t-over" style="margin:8px 0">Krok {{ step() }} z 2</div>
      <div class="r-step" aria-hidden="true"><i class="on"></i><i [class.on]="step() === 2"></i></div>

      @if (step() === 1) {
        <h1 class="t-display" style="margin:24px 0 8px">Kim jesteś na Rynku?</h1>
        <p class="muted" style="margin-bottom:20px">Wybierz, od czego zaczynasz. Możesz zaznaczyć kilka ról i zmienić je w każdej chwili.</p>
        <div class="opts" role="group" aria-label="Role">
          @for (o of options; track o.role) {
            <button type="button" class="r-opt" [class.on]="roles().has(o.role)" [attr.aria-pressed]="roles().has(o.role)" (click)="toggle(o.role)">
              <span class="ico"><r-icon [name]="o.icon" /></span>
              <span class="grow"><span class="t-h3" style="font-size:16px;line-height:22px;display:block">{{ o.label }}</span><span class="t-cap" style="color:var(--ink)">{{ o.hint }}</span></span>
              <span class="r-cb" [class.on]="roles().has(o.role)" aria-hidden="true"></span>
            </button>
          }
        </div>
        <div class="row" style="justify-content:flex-end;margin-top:24px">
          <button type="button" class="r-btn" [disabled]="!roles().size || busy()" (click)="saveRoles()">Dalej</button>
        </div>
      } @else {
        <h1 class="t-h1" style="margin:24px 0 8px">Co Cię interesuje?</h1>
        <p class="muted" style="margin-bottom:16px">Dopasujemy feed. Wybierz dowolnie wiele.</p>
        <div class="r-chips wrap-row" style="flex-wrap:wrap" role="group" aria-label="Zainteresowania">
          @for (c of categoryNames(); track c) {
            <button type="button" class="r-chip" [class.sel]="interests().has(c)" [class.out]="!interests().has(c)" [attr.aria-pressed]="interests().has(c)" (click)="toggleInterest(c)">
              @if (interests().has(c)) { <r-icon name="check" [size]="16" /> }{{ c }}
            </button>
          }
        </div>
        <div class="r-field" style="margin-top:20px;max-width:420px">
          <label class="r-label" for="loc">Twoja lokalizacja</label>
          <div class="r-input"><r-icon name="pin" [size]="20" /><input id="loc" name="loc" autocomplete="address-level2" [ngModel]="location()" (ngModelChange)="location.set($event); locQuery.next($event)" /></div>
          @if (locations().length && showSugg()) {
            <ul class="sugg" role="listbox" aria-label="Podpowiedzi miejscowości">
              @for (l of locations(); track l.city) {
                <li><button type="button" role="option" (click)="location.set(l.city); showSugg.set(false)">{{ l.city }}, {{ l.region }}</button></li>
              }
            </ul>
          }
        </div>
        <div class="row wrap-row" style="margin-top:24px;gap:8px">
          <button type="button" class="r-btn" [disabled]="busy()" (click)="finish()">Pokaż mi oferty</button>
          <button type="button" class="r-btn ghost" (click)="skip()">Pomiń na razie</button>
        </div>
      }
    </div>
  `,
})
export class OnboardingPage {
  private readonly api = inject(Apis);
  private readonly auth = inject(AuthStore);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  protected readonly options: RoleOption[] = [
    { role: 'BUYER', label: 'Kupujący', hint: 'Szukam produktów i usług', icon: 'cart' },
    { role: 'SERVICE_PROVIDER', label: 'Usługodawca', hint: 'Fachowiec lub freelancer — oferuję swoje usługi', icon: 'tool' },
    { role: 'MERCHANT', label: 'Merchant', hint: 'Sklep lub firma — sprzedaję produkty', icon: 'store' },
  ];

  protected readonly step = signal<1 | 2>(1);
  protected readonly busy = signal(false);
  protected readonly roles = signal(new Set<Role>(this.auth.roles().length ? this.auth.roles() : ['BUYER']));
  protected readonly interests = signal(new Set<string>());
  protected readonly location = signal('');
  protected readonly showSugg = signal(true);
  protected readonly locQuery = new Subject<string>();

  /** Zapisane preferencje: ponowne wejście w onboarding pokazuje wybór, a zapis nie zeruje lokalizacji ani motywu z ustawień. */
  private readonly prefs = apiResource({ params: () => this.auth.user()?.id ?? undefined, stream: () => this.api.identity.getPreferences() });
  private prefilled = false;

  constructor() {
    effect(() => {
      const p = this.prefs.value();
      if (!p || this.prefilled) return;
      this.prefilled = true;
      if (!this.interests().size) this.interests.set(new Set(p.interests));
      if (!this.location()) this.location.set(p.location ?? '');
    });
  }

  private readonly categories = apiResource({ stream: () => this.api.catalog.listCategories() });
  protected readonly categoryNames = computed(() => (this.categories.value() ?? []).map((c) => c.name));
  protected readonly locations = toSignal(
    this.locQuery.pipe(debounceTime(250), distinctUntilChanged(), switchMap((q) => (q.length >= 2 ? this.api.search.searchLocations(q) : of([])))),
    { initialValue: [] },
  );

  protected toggle(role: Role): void {
    this.roles.update((s) => {
      const next = new Set(s);
      if (next.has(role)) next.delete(role);
      else next.add(role);
      return next;
    });
  }

  protected toggleInterest(name: string): void {
    this.interests.update((s) => {
      const next = new Set(s);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });
  }

  protected saveRoles(): void {
    this.busy.set(true);
    this.api.identity.setRoles([...this.roles()]).subscribe({
      next: (user) => {
        this.auth.setUser(user);
        this.busy.set(false);
        this.step.set(2);
      },
      error: (e) => {
        this.busy.set(false);
        this.toast.error(e);
      },
    });
  }

  protected finish(): void {
    this.busy.set(true);
    this.api.identity.setPreferences({ interests: [...this.interests()], location: this.location() || null, theme: this.prefs.value()?.theme ?? 'system' }).subscribe({
      next: () => this.done(),
      error: (e) => {
        this.busy.set(false);
        this.toast.error(e);
      },
    });
  }

  protected skip(): void {
    this.done();
  }

  private done(): void {
    const seller = this.roles().has('MERCHANT') || this.roles().has('SERVICE_PROVIDER');
    void this.router.navigateByUrl(seller && !this.roles().has('BUYER') ? '/sprzedawca' : '/');
  }
}
