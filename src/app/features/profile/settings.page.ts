import { ChangeDetectionStrategy, Component, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { tap } from 'rxjs';
import { Router } from '@angular/router';
import { apiResource } from '../../core/api/api-resource';
import { Apis } from '../../core/api/apis';
import { SerialSaver } from '../../core/http/serial-saver';
import type { NotificationSettings, Preferences, Role } from '../../core/api/models';
import { DateTimePipe } from '../../core/format/format.pipes';
import { AuthStore } from '../../core/auth/auth.store';
import { ThemeService } from '../../core/theme.service';
import { ToastService } from '../../core/toast.service';
import { PageHeader } from '../../ui/page-header';
import { Sheet } from '../../ui/sheet';

/**
 * Ustawienia konta. identity: PATCH /users/me, PUT /users/me/roles, PUT /users/me/preferences, weryfikacja telefonu
 * (/auth/phone/verify/request + /confirm), DELETE /users/me (RODO), POST /auth/logout.
 * notification: GET/PUT /notifications/settings, POST/DELETE /notifications/devices (push w tej przeglądarce).
 */
@Component({
  selector: 'r-settings-page',
  imports: [FormsModule, PageHeader, Sheet, DateTimePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    section { margin-top: 20px; }
    .sw-row { display: flex; align-items: center; gap: 12px; min-height: 52px; }
  `,
  template: `
    <div class="page narrow">
      <r-page-header title="Ustawienia konta" [large]="true" />

      <section aria-labelledby="s-data">
        <h2 id="s-data" class="t-h3">Dane</h2>
        <form (ngSubmit)="saveProfile()" style="margin-top:8px">
          <label class="r-field" style="display:block"><span class="r-label">Imię lub nazwa</span><span class="r-input"><input name="dn" [(ngModel)]="displayName" autocomplete="name" /></span></label>
          <label class="r-field" style="display:block"><span class="r-label">E-mail</span><span class="r-input"><input name="em" type="email" [(ngModel)]="email" autocomplete="email" /></span></label>
          <button type="submit" class="r-btn sm">Zapisz dane</button>
        </form>
      </section>

      <section aria-labelledby="s-phone">
        <h2 id="s-phone" class="t-h3">Telefon @if (auth.user()?.phoneVerified) { <span class="r-status ok">Zweryfikowany</span> } @else { <span class="r-status warn">Niezweryfikowany</span> }</h2>
        <div class="row" style="margin-top:8px">
          <label class="r-input grow"><span class="sr-only">Numer telefonu</span><input name="ph" [(ngModel)]="phone" autocomplete="tel" placeholder="+48 600 000 000" /></label>
          <button type="button" class="r-btn sm secondary" [disabled]="auth.user()?.phoneVerified && phone === auth.user()?.phone" (click)="sendCode()">Wyślij kod SMS</button>
        </div>
        @if (codeSent()) {
          <div class="row" style="margin-top:8px">
            <label class="r-input grow"><span class="sr-only">Kod z SMS</span><input name="code" [(ngModel)]="code" inputmode="numeric" maxlength="6" autocomplete="one-time-code" placeholder="Kod z SMS" /></label>
            <button type="button" class="r-btn sm" (click)="confirmCode()">Potwierdź</button>
          </div>
        }
      </section>

      <section aria-labelledby="s-roles">
        <h2 id="s-roles" class="t-h3">Role</h2>
        <p class="t-cap">Jedno konto może łączyć kilka ról. Rola sprzedawcy otwiera panel sprzedawcy.</p>
        @for (r of roleOptions; track r.role) {
          <label class="r-check-row"><input type="checkbox" class="sr-only" [checked]="roles().has(r.role)" (change)="toggleRole(r.role)" /><span class="r-cb" [class.on]="roles().has(r.role)" aria-hidden="true"></span>{{ r.label }}</label>
        }
        <button type="button" class="r-btn sm" style="margin-top:8px" (click)="saveRoles()" [disabled]="!roles().size">Zapisz role</button>
      </section>

      <section aria-labelledby="s-pref">
        <h2 id="s-pref" class="t-h3">Preferencje</h2>
        <label class="r-field" style="display:block;margin-top:8px"><span class="r-label">Lokalizacja</span><span class="r-input"><input name="loc" [(ngModel)]="location" autocomplete="address-level2" /></span></label>
        <div class="sw-row"><span class="grow" id="sw-dark">Motyw ciemny</span><button type="button" class="r-sw" role="switch" aria-labelledby="sw-dark" [class.on]="theme.theme() === 'dark'" [attr.aria-checked]="theme.theme() === 'dark'" (click)="toggleTheme()"></button></div>
        <button type="button" class="r-btn sm" (click)="savePrefs()">Zapisz preferencje</button>
      </section>

      @if (notif(); as n) {
        <section aria-labelledby="s-notif">
          <h2 id="s-notif" class="t-h3">Powiadomienia</h2>
          <div class="sw-row"><span class="grow" id="sw-push">Powiadomienia push w tej przeglądarce</span><button type="button" class="r-sw" role="switch" aria-labelledby="sw-push" [class.on]="!!deviceId()" [attr.aria-checked]="!!deviceId()" (click)="togglePush()"></button></div>
          <div class="sw-row"><span class="grow" id="sw-mail">E-mail</span><button type="button" class="r-sw" role="switch" aria-labelledby="sw-mail" [class.on]="n.email" [attr.aria-checked]="n.email" (click)="patchNotif({ email: !n.email })"></button></div>
          @for (c of notifCategories; track c.key) {
            <div class="sw-row"><span class="grow" [id]="'sw-' + c.key">{{ c.label }}</span><button type="button" class="r-sw" role="switch" [attr.aria-labelledby]="'sw-' + c.key" [class.on]="n.categories[c.key]" [attr.aria-checked]="n.categories[c.key]" (click)="patchCategory(c.key)"></button></div>
          }
        </section>
      }

      <section aria-labelledby="s-sessions">
        <h2 id="s-sessions" class="t-h3">Zalogowane urządzenia</h2>
        @for (s of sessions.value() ?? []; track s.id) {
          <div class="sw-row"><span class="grow">Zalogowano {{ s.createdAt | dateTime }}</span>@if (s.current) { <span class="r-status ok">To urządzenie</span> }</div>
        }
        @if ((sessions.value() ?? []).length > 1) {
          <button type="button" class="r-btn sm ghost" style="margin-top:8px" (click)="logoutOthers()">Wyloguj z pozostałych urządzeń</button>
        }
      </section>

      <section aria-labelledby="s-danger">
        <h2 id="s-danger" class="t-h3">Konto</h2>
        <div class="row wrap-row" style="margin-top:8px">
          <button type="button" class="r-btn ghost" (click)="logout()">Wyloguj się</button>
          <button type="button" class="r-btn danger" (click)="deleteOpen.set(true)">Usuń konto</button>
        </div>
      </section>
    </div>
    @if (deleteOpen()) {
      <r-sheet title="Usunąć konto?" (closed)="deleteOpen.set(false)">
        <p>Usuniemy Twoje dane zgodnie z RODO. Aktywne zamówienia i rezerwacje zostaną anulowane. Tej operacji nie można cofnąć.</p>
        <button type="button" class="r-btn danger block" style="margin-top:12px" (click)="deleteAccount()">Usuń konto na stałe</button>
      </r-sheet>
    }
  `,
})
export class SettingsPage {
  protected readonly auth = inject(AuthStore);
  protected readonly theme = inject(ThemeService);
  private readonly api = inject(Apis);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);

  protected readonly roleOptions: { role: Role; label: string }[] = [{ role: 'BUYER', label: 'Kupujący' }, { role: 'SERVICE_PROVIDER', label: 'Usługodawca' }, { role: 'MERCHANT', label: 'Sklep' }];
  protected readonly notifCategories: { key: keyof NotificationSettings['categories']; label: string }[] = [
    { key: 'messages', label: 'Nowe wiadomości' }, { key: 'orders', label: 'Zamówienia' }, { key: 'bookings', label: 'Rezerwacje i przypomnienia' }, { key: 'followed', label: 'Nowe oferty obserwowanych kanałów' },
  ];
  protected readonly roles = signal(new Set<Role>());
  protected readonly codeSent = signal(false);
  protected readonly deleteOpen = signal(false);
  protected readonly notif = signal<NotificationSettings | null>(null);
  protected readonly deviceId = signal<string | null>(readDevice());
  protected displayName = '';
  protected email = '';
  protected phone = '';
  protected code = '';
  protected location = '';
  /** Zainteresowania z onboardingu: zapis preferencji w ustawieniach nie może ich zerować. */
  private interests: string[] = [];
  /** Motyw zapisany na serwerze (może być „system”): zastępujemy go tylko, gdy użytkownik kliknie przełącznik. */
  private serverTheme: Preferences['theme'] = 'system';
  private themeChosen = false;

  protected readonly sessions = apiResource({ params: () => this.auth.user()?.id ?? undefined, stream: () => this.api.identity.listSessions() });

  private readonly settings = apiResource({ stream: () => this.api.notification.getSettings() });
  private readonly prefs = apiResource({ params: () => this.auth.user()?.id ?? undefined, stream: () => this.api.identity.getPreferences() });
  /** Ostatni stan potwierdzony przez serwer: do niego wracamy, gdy zapis się nie uda. */
  private confirmed: NotificationSettings | null = null;
  /** PUT niesie komplet ustawień, więc zapisy idą po jednym: inaczej wygrywa żądanie, które dotrze ostatnie, a nie najnowsze. */
  private readonly notifSaver = new SerialSaver<NotificationSettings>(
    (value) => this.api.notification.setSettings(value).pipe(tap((saved) => (this.confirmed = saved))),
    (e) => (this.notif.set(this.confirmed), this.toast.error(e)),
  );

  protected logoutOthers(): void {
    this.api.identity.logoutOtherSessions().subscribe({
      next: () => {
        this.toast.show('Wylogowano z pozostałych urządzeń');
        this.sessions.reload();
      },
      error: (e) => this.toast.error(e),
    });
  }

  constructor() {
    effect(() => {
      const p = this.prefs.value();
      if (!p) return;
      this.location = p.location ?? '';
      this.interests = p.interests;
      this.serverTheme = p.theme;
    });
    effect(() => {
      const u = this.auth.user();
      if (!u) return;
      this.displayName = u.displayName;
      this.email = u.email;
      this.phone = u.phone ?? '';
      this.roles.set(new Set(u.roles));
    });
    effect(() => {
      this.confirmed = this.settings.value() ?? null;
      this.notif.set(this.confirmed);
    });
  }

  protected saveProfile(): void {
    this.api.identity.updateMe({ displayName: this.displayName, email: this.email }).subscribe({ next: (u) => (this.auth.setUser(u), this.toast.show('Dane zapisane')), error: (e) => this.toast.error(e) });
  }

  protected sendCode(): void {
    this.api.identity.requestPhoneVerification(this.phone).subscribe({ next: () => (this.codeSent.set(true), this.toast.show('Wysłaliśmy kod SMS')), error: (e) => this.toast.error(e) });
  }

  protected confirmCode(): void {
    this.api.identity.confirmPhoneVerification(this.code).subscribe({
      next: () => {
        this.codeSent.set(false);
        this.toast.show('Telefon zweryfikowany');
        this.auth.loadMe().subscribe({ error: () => undefined });
      },
      error: (e) => this.toast.error(e),
    });
  }

  protected toggleRole(role: Role): void {
    this.roles.update((s) => {
      const n = new Set(s);
      if (n.has(role)) n.delete(role);
      else n.add(role);
      return n;
    });
  }

  protected saveRoles(): void {
    this.api.identity.setRoles([...this.roles()]).subscribe({ next: (u) => (this.auth.setUser(u), this.toast.show('Role zapisane')), error: (e) => this.toast.error(e) });
  }

  protected toggleTheme(): void {
    this.themeChosen = true;
    this.theme.toggle();
  }

  protected savePrefs(): void {
    this.api.identity.setPreferences({ interests: this.interests, location: this.location || null, theme: this.themeChosen ? this.theme.theme() : this.serverTheme }).subscribe({ next: () => this.toast.show('Preferencje zapisane'), error: (e) => this.toast.error(e) });
  }

  /** Zmiana od razu w widoku (kolejne kliknięcia budują się na aktualnym stanie), zapis przez {@link SerialSaver}. */
  protected patchNotif(change: Partial<NotificationSettings>): void {
    const next = { ...this.notif()!, ...change };
    this.notif.set(next);
    this.notifSaver.push(next);
  }

  protected patchCategory(key: keyof NotificationSettings['categories']): void {
    const n = this.notif()!;
    this.patchNotif({ categories: { ...n.categories, [key]: !n.categories[key] } });
  }

  /** Token push (FCM) nie jest jeszcze podpięty — rejestrujemy urządzenie z identyfikatorem przeglądarki. */
  protected togglePush(): void {
    const id = this.deviceId();
    if (id) {
      this.api.notification.unregisterDevice(id).subscribe({ next: () => (this.deviceId.set(null), writeDevice(null)), error: (e) => this.toast.error(e) });
    } else {
      this.api.notification.registerDevice(crypto.randomUUID(), 'WEB').subscribe({ next: (d) => (this.deviceId.set(d.id), writeDevice(d.id)), error: (e) => this.toast.error(e) });
    }
  }

  protected logout(): void {
    this.auth.logout().subscribe(() => void this.router.navigateByUrl('/'));
  }

  protected deleteAccount(): void {
    this.api.identity.deleteMe().subscribe({
      next: () => {
        this.auth.clear();
        this.toast.show('Konto usunięte');
        void this.router.navigateByUrl('/');
      },
      error: (e) => this.toast.error(e),
    });
  }
}

function readDevice(): string | null {
  try {
    return localStorage.getItem('rynek.deviceId');
  } catch {
    return null;
  }
}

function writeDevice(id: string | null): void {
  try {
    if (id) localStorage.setItem('rynek.deviceId', id);
    else localStorage.removeItem('rynek.deviceId');
  } catch {
    /* bez pamięci urządzenia */
  }
}
