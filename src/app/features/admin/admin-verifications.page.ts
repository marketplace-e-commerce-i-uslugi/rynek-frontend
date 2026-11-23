import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { apiResource } from '../../core/api/api-resource';
import { Apis } from '../../core/api/apis';
import type { VerificationApplication } from '../../core/api/models';
import { ConfirmService } from '../../core/confirm.service';
import { ToastService } from '../../core/toast.service';
import { StateView } from '../../ui/state-view';

/**
 * Weryfikacja kanałów (rola ADMIN): channel GET /admin/channel-verifications, POST /admin/channel-verifications/{id}/approve i /reject.
 * Admin porównuje dane firmy z dokumentami (adresy plików są krótko ważne), a zatwierdzenie daje kanałowi znak weryfikacji.
 */
@Component({
  selector: 'r-admin-verifications-page',
  imports: [RouterLink, StateView],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .app { display: grid; gap: 8px; margin-top: 12px; }
    .data { display: grid; grid-template-columns: max-content 1fr; gap: 2px 12px; margin: 0; }
    .data dt { color: var(--ink-muted); }
    .data dd { margin: 0; overflow-wrap: anywhere; }
    .acts { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 4px; }
  `,
  template: `
    <div class="page">
      <h1 class="t-h1" style="margin-bottom:12px">Weryfikacja kanałów</h1>
      <nav class="r-chips" aria-label="Panel administratora">
        <a class="r-chip" routerLink="/admin/zgloszenia">Zgłoszenia treści</a>
        <a class="r-chip on" routerLink="/admin/weryfikacje" aria-current="page">Weryfikacja kanałów</a>
      </nav>

      <r-state [res]="applications" emptyTitle="Brak wniosków" emptyText="Żaden kanał nie czeka teraz na weryfikację." emptyIcon="shield">
        @for (a of applications.value() ?? []; track a.channelId) {
          <article class="r-card app">
            <div class="row wrap-row" style="gap:6px"><b class="grow">{{ a.name }}</b><a class="t-cap brandc" [routerLink]="['/kanal', a.handle]">&#64;{{ a.handle }}</a></div>
            <dl class="data">
              <dt>Firma</dt><dd>{{ a.companyName }}</dd>
              <dt>NIP</dt><dd>{{ a.nip }}</dd>
              <dt>Adres</dt><dd>{{ a.registeredAddress }}</dd>
              <dt>Dokumenty</dt>
              <dd>
                @for (d of a.documents; track d.mediaId; let i = $index) {
                  @if (d.url) { <a class="brandc" [href]="d.url" target="_blank" rel="noopener">Dokument {{ i + 1 }}</a> } @else { <span>Dokument {{ i + 1 }} (adres niedostępny)</span> }
                  @if (!$last) { <span> · </span> }
                }
              </dd>
            </dl>
            <div class="acts">
              <button type="button" class="r-btn sm" (click)="decide(a, true)">Zatwierdź</button>
              <button type="button" class="r-btn sm danger" (click)="decide(a, false)">Odrzuć</button>
            </div>
          </article>
        }
      </r-state>
    </div>
  `,
})
export class AdminVerificationsPage {
  private readonly api = inject(Apis);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmService);

  protected readonly applications = apiResource({ stream: () => this.api.channel.listVerificationApplications() });

  protected async decide(a: VerificationApplication, approved: boolean): Promise<void> {
    const ok = await this.confirm.ask({
      title: approved ? `Zatwierdzić kanał „${a.name}”?` : `Odrzucić wniosek kanału „${a.name}”?`,
      message: approved ? 'Kanał i jego oferty dostaną znak weryfikacji.' : 'Sprzedawca będzie mógł zgłosić dokumenty ponownie.',
      confirm: approved ? 'Zatwierdź' : 'Odrzuć',
      danger: !approved,
    });
    if (!ok) return;
    (approved ? this.api.channel.approveVerification(a.channelId) : this.api.channel.rejectVerification(a.channelId)).subscribe({
      next: () => {
        this.toast.show(approved ? 'Kanał zweryfikowany' : 'Wniosek odrzucony');
        this.applications.reload();
      },
      error: (e) => this.toast.error(e),
    });
  }
}
