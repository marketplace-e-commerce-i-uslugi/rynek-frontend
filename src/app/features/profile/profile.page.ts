import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AuthStore } from '../../core/auth/auth.store';
import { ThemeService } from '../../core/theme.service';
import { Avatar } from '../../ui/avatar';
import { Icon, IconName } from '../../ui/icon';

interface Entry {
  label: string;
  hint: string;
  icon: IconName;
  link: string;
}

/** Profil: konto, zamówienia i rezerwacje, zapisane, panel sprzedawcy, ustawienia (02-architektura-informacji.md). */
@Component({
  selector: 'r-profile-page',
  imports: [RouterLink, Avatar, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .entry { display: flex; align-items: center; gap: 14px; min-height: 64px; padding: 8px 12px; border-radius: var(--radius-md); color: var(--ink); }
    .entry:hover { background: var(--surface-muted); }
    .ico { display: grid; place-items: center; width: 44px; height: 44px; border-radius: var(--radius-md); background: var(--surface-muted); flex: none; }
  `,
  template: `
    <div class="page narrow">
      @if (auth.user(); as u) {
        <div class="row" style="gap:14px;padding:12px 0">
          <r-avatar [name]="u.displayName" [src]="u.avatarUrl" size="lg" />
          <div class="grow"><h1 class="t-h1">{{ u.displayName }}</h1><div class="t-cap">{{ u.email }}</div>
            <div class="row wrap-row" style="margin-top:6px;gap:6px">@for (r of roleLabels(u.roles); track r) { <span class="r-status ok">{{ r }}</span> }</div>
          </div>
        </div>
      }
      @if (auth.isAdmin()) {
        <a class="entry" routerLink="/admin/zgloszenia" style="margin-bottom:8px"><span class="ico"><r-icon name="flag" /></span><span class="grow"><b>Moderacja zgłoszeń</b><span class="t-cap" style="display:block">Oferty, pytania i opinie zgłoszone przez użytkowników</span></span><r-icon name="chevron" [size]="20" /></a>
      }
      @if (auth.isSeller()) {
        <a class="r-btn accent block" routerLink="/sprzedawca/oferta/nowa"><r-icon name="plus" [size]="20" />Dodaj ofertę</a>
        <a class="entry" routerLink="/sprzedawca" style="margin-top:8px"><span class="ico"><r-icon name="chart" /></span><span class="grow"><b>Panel sprzedawcy</b><span class="t-cap" style="display:block">Oferty, zamówienia, rezerwacje, statystyki</span></span><r-icon name="chevron" [size]="20" /></a>
        @if (auth.user()?.channelHandle; as h) {
          <a class="entry" [routerLink]="['/kanal', h]"><span class="ico"><r-icon name="store" /></span><span class="grow"><b>Mój kanał</b><span class="t-cap" style="display:block">Tak widzą Cię kupujący</span></span><r-icon name="chevron" [size]="20" /></a>
        }
      } @else {
        <a class="entry" routerLink="/witaj"><span class="ico"><r-icon name="store" /></span><span class="grow"><b>Zacznij sprzedawać</b><span class="t-cap" style="display:block">Dodaj rolę merchanta lub usługodawcy</span></span><r-icon name="chevron" [size]="20" /></a>
      }
      <hr class="hr" />
      <nav aria-label="Moje konto">
        @for (e of entries; track e.link) {
          <a class="entry" [routerLink]="e.link"><span class="ico"><r-icon [name]="e.icon" /></span><span class="grow"><b>{{ e.label }}</b><span class="t-cap" style="display:block">{{ e.hint }}</span></span><r-icon name="chevron" [size]="20" /></a>
        }
      </nav>
      <hr class="hr" />
      <button type="button" class="entry" style="width:100%;border:0;background:none;cursor:pointer;font:inherit" (click)="theme.toggle()">
        <span class="ico"><r-icon name="moon" /></span><span class="grow" style="text-align:left"><b>Motyw: {{ theme.theme() === 'dark' ? 'ciemny' : 'jasny' }}</b><span class="t-cap" style="display:block">Przełącz na {{ theme.theme() === 'dark' ? 'jasny' : 'ciemny' }}</span></span>
      </button>
      <button type="button" class="r-btn ghost block" style="margin-top:12px" (click)="logout()"><r-icon name="logout" [size]="20" />Wyloguj się</button>
    </div>
  `,
})
export class ProfilePage {
  protected readonly auth = inject(AuthStore);
  protected readonly theme = inject(ThemeService);
  private readonly router = inject(Router);

  protected readonly entries: Entry[] = [
    { label: 'Moje zamówienia', hint: 'Status, śledzenie, zwroty, opinie', icon: 'box', link: '/profil/zamowienia' },
    { label: 'Moje rezerwacje', hint: 'Terminy usług, kalendarz, opinie', icon: 'calendar', link: '/profil/rezerwacje' },
    { label: 'Zapisane', hint: 'Oferty, do których chcesz wrócić', icon: 'heart', link: '/profil/zapisane' },
    { label: 'Adresy', hint: 'Adresy dostaw i wykonania usług', icon: 'pin', link: '/profil/adresy' },
    { label: 'Powiadomienia', hint: 'Wiadomości, zamówienia, obserwowane kanały', icon: 'bell', link: '/powiadomienia' },
    { label: 'Ustawienia konta', hint: 'Dane, telefon, role, powiadomienia, usunięcie konta', icon: 'settings', link: '/profil/ustawienia' },
  ];

  protected roleLabels(roles: string[]): string[] {
    const map: Record<string, string> = { BUYER: 'Kupujący', SERVICE_PROVIDER: 'Usługodawca', MERCHANT: 'Merchant', ADMIN: 'Administrator' };
    return roles.map((r) => map[r] ?? r);
  }

  protected logout(): void {
    this.auth.logout().subscribe(() => void this.router.navigateByUrl('/'));
  }
}
