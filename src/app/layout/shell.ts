import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { SessionCounts } from '../core/stores/session-counts';
import { BottomNav } from '../ui/bottom-nav';
import { SideNav } from '../ui/side-nav';
import { TopBar } from './top-bar';

/**
 * Główny układ (02-architektura-informacji.md): web — boczne menu 232 px (zwinięte do ikon < 1100 px),
 * nagłówek z wyszukiwarką, treść; mobile (< 800 px) — nagłówek, treść i dolny pasek.
 */
@Component({
  selector: 'r-shell',
  imports: [RouterOutlet, TopBar, SideNav, BottomNav],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .body { display: flex; min-height: calc(100vh - 64px); }
    .side { display: none; }
    main { flex: 1; min-width: 0; padding-bottom: 88px; }
    .bottom { position: fixed; left: 0; right: 0; bottom: 0; z-index: 30; }
    @media (min-width: 800px) {
      .side { display: block; position: sticky; top: 64px; height: calc(100vh - 64px); }
      .side ::ng-deep .r-side { height: 100%; }
      main { padding-bottom: 24px; }
      .bottom { display: none; }
    }
    @media (min-width: 800px) and (max-width: 1099px) {
      .side ::ng-deep .r-side { width: 76px; }
      .side ::ng-deep .r-side .label, .side ::ng-deep .r-side .r-side-h, .side ::ng-deep .r-side .more { display: none; }
      /* Licznik wiadomości zostaje widoczny jako plakietka na rogu ikony (dolna nawigacja jest od 800 px schowana). */
      .side ::ng-deep .r-side a { position: relative; }
      .side ::ng-deep .r-side .r-dot { position: absolute; top: 4px; right: 12px; margin: 0; }
    }
  `,
  template: `
    <r-top-bar />
    <div class="body">
      <div class="side"><r-side-nav [channels]="counts.followed()" [unread]="counts.unreadMessages()" /></div>
      <main id="tresc" tabindex="-1"><router-outlet /></main>
    </div>
    <div class="bottom"><r-bottom-nav [unread]="counts.unreadMessages()" /></div>
  `,
})
export class Shell {
  protected readonly counts = inject(SessionCounts);
}
