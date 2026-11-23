import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { apiResource } from '../../core/api/api-resource';
import { Apis } from '../../core/api/apis';
import { cursorPager } from '../../core/api/cursor-pager';
import type { AdminReport, ReportRequest, ReportStatus } from '../../core/api/models';
import { ConfirmService } from '../../core/confirm.service';
import { DateTimePipe } from '../../core/format/format.pipes';
import { ToastService } from '../../core/toast.service';
import { Icon } from '../../ui/icon';
import { LoadMore } from '../../ui/load-more';
import { StateView } from '../../ui/state-view';

type TargetType = ReportRequest['targetType'];

const STATUSES: { id: ReportStatus; label: string }[] = [
  { id: 'OPEN', label: 'Otwarte' }, { id: 'RESOLVED', label: 'Rozpatrzone' }, { id: 'REJECTED', label: 'Odrzucone' },
];
const TYPES: { id: TargetType | null; label: string }[] = [
  { id: null, label: 'Wszystkie' }, { id: 'OFFER', label: 'Oferty' }, { id: 'QUESTION', label: 'Pytania' }, { id: 'REVIEW', label: 'Opinie' }, { id: 'CHAT', label: 'Rozmowy' },
];
const TYPE_LABEL: Record<TargetType, string> = { OFFER: 'Oferta', QUESTION: 'Pytanie', REVIEW: 'Opinia', CHAT: 'Rozmowa' };
const REMOVE_LABEL: Record<TargetType, string> = { OFFER: 'Zablokuj ofertę', QUESTION: 'Usuń pytanie', REVIEW: 'Usuń opinię', CHAT: '' };

/**
 * Moderacja zgłoszeń treści (rola ADMIN): engagement GET /admin/reports, POST /admin/reports/{id}/reject i /resolve, POST /admin/offers/{id}/unblock.
 * Rozstrzygnięcie dotyczy treści, więc zamyka wszystkie otwarte zgłoszenia o niej. Rozmów nie usuwamy z tego panelu.
 */
@Component({
  selector: 'r-admin-reports-page',
  imports: [FormsModule, RouterLink, Icon, LoadMore, StateView, DateTimePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .rep { display: grid; gap: 8px; margin-top: 12px; }
    .text { margin: 0; white-space: pre-wrap; overflow-wrap: anywhere; }
    .acts { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 4px; }
  `,
  template: `
    <div class="page">
      <h1 class="t-h1" style="margin-bottom:12px">Zgłoszenia treści</h1>
      <nav class="r-chips" aria-label="Panel administratora" style="margin-bottom:8px">
        <a class="r-chip on" routerLink="/admin/zgloszenia" aria-current="page">Zgłoszenia treści</a>
        <a class="r-chip" routerLink="/admin/weryfikacje">Weryfikacja kanałów</a>
      </nav>
      <div class="row wrap-row" style="gap:8px">
        <div class="r-chips" role="radiogroup" aria-label="Status zgłoszeń">
          @for (s of statuses; track s.id) { <button type="button" class="r-chip" role="radio" [class.on]="status() === s.id" [attr.aria-checked]="status() === s.id" (click)="status.set(s.id)">{{ s.label }}</button> }
        </div>
        <div class="r-chips" role="radiogroup" aria-label="Rodzaj treści">
          @for (t of types; track t.label) { <button type="button" class="r-chip" role="radio" [class.on]="type() === t.id" [attr.aria-checked]="type() === t.id" (click)="type.set(t.id)">{{ t.label }}</button> }
        </div>
      </div>

      <r-state [res]="reports" emptyTitle="Brak zgłoszeń" emptyText="W tym widoku nie ma żadnych zgłoszeń." emptyIcon="flag">
        @for (r of pager.items(); track r.id) {
          <article class="r-card rep">
            <div class="row wrap-row" style="gap:6px">
              <span class="r-status">{{ typeLabel(r.targetType) }}</span>
              <span class="r-status" [class.ok]="r.status === 'RESOLVED'" [class.warn]="r.status === 'OPEN'">{{ statusLabel(r.status) }}</span>
              @if (r.reportsCount > 1) { <span class="r-status warn">{{ r.reportsCount }} zgłoszenia</span> }
              <span class="t-cap grow" style="text-align:right">{{ r.createdAt | dateTime }}</span>
            </div>
            <div>
              @if (r.preview.link) { <a class="r-title" [routerLink]="r.preview.link">{{ r.preview.title }}</a> } @else { <b>{{ r.preview.title }}</b> }
              @if (!r.preview.available && r.targetType === 'OFFER') { <span class="t-cap"> · niedostępna w serwisie</span> }
              @if (r.preview.author) { <div class="t-cap">Autor: {{ r.preview.author }}</div> }
              @if (r.preview.text) { <p class="text">{{ r.preview.text }}</p> }
            </div>
            <div class="t-cap"><b style="color:var(--ink)">Powód zgłoszenia:</b> {{ r.reason }}</div>

            @if (r.status === 'OPEN') {
              <label class="r-input"><span class="sr-only">Notatka moderatora</span>
                <input type="text" maxlength="500" placeholder="Notatka (opcjonalnie)" [ngModel]="note(r.id)" (ngModelChange)="setNote(r.id, $event)" [name]="'note-' + r.id" />
              </label>
              <div class="acts">
                <button type="button" class="r-btn sm secondary" [disabled]="busy()" (click)="reject(r)">Odrzuć zgłoszenie</button>
                <button type="button" class="r-btn sm ghost" [disabled]="busy()" (click)="resolve(r, false)">Rozpatrz bez usuwania</button>
                @if (r.targetType !== 'CHAT') { <button type="button" class="r-btn sm danger" [disabled]="busy()" (click)="remove(r)"><r-icon name="trash" [size]="16" />{{ removeLabel(r.targetType) }}</button> }
              </div>
            } @else {
              <div class="t-cap">
                {{ r.status === 'RESOLVED' ? (r.contentRemoved ? (r.targetType === 'OFFER' ? (isBlocked(r) ? 'Oferta zablokowana' : 'Oferta zablokowana, blokada zdjęta') : 'Treść usunięta') : 'Rozpatrzone bez usuwania treści') : 'Odrzucone: bez naruszenia' }}
                @if (r.resolvedAt) { · {{ r.resolvedAt | dateTime }} }
                @if (r.note) { · {{ r.note }} }
              </div>
              @if (isBlocked(r)) {
                <div class="acts"><button type="button" class="r-btn sm ghost" [disabled]="busy()" (click)="unblock(r)">Odblokuj ofertę</button></div>
              }
            }
          </article>
        }
        <r-load-more [visible]="pager.hasMore()" [loading]="pager.loading()" [failed]="pager.failed()" (more)="pager.loadMore()" />
      </r-state>
    </div>
  `,
})
export class AdminReportsPage {
  private readonly api = inject(Apis);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmService);

  protected readonly statuses = STATUSES;
  protected readonly types = TYPES;
  protected readonly status = signal<ReportStatus>('OPEN');
  protected readonly type = signal<TargetType | null>(null);
  protected readonly busy = signal(false);
  private readonly notes = signal<Record<string, string>>({});
  /** Oferty odblokowane w tej sesji: zgłoszenie zachowuje historię, ale nie pokazuje już blokady. */
  private readonly unblocked = signal<ReadonlySet<string>>(new Set());

  protected isBlocked(r: AdminReport): boolean {
    return r.status === 'RESOLVED' && r.contentRemoved && r.targetType === 'OFFER' && !this.unblocked().has(r.targetId);
  }

  protected readonly reports = apiResource({
    params: () => ({ status: this.status(), type: this.type() }),
    stream: ({ params }) => this.api.engagement.listAdminReports(params),
  });
  protected readonly pager = cursorPager(
    () => this.reports.value(),
    (cursor) => this.api.engagement.listAdminReports({ status: this.status(), type: this.type(), cursor }),
    (r) => r.id,
  );

  protected typeLabel(t: TargetType): string {
    return TYPE_LABEL[t];
  }

  protected removeLabel(t: TargetType): string {
    return REMOVE_LABEL[t];
  }

  protected statusLabel(s: ReportStatus): string {
    return STATUSES.find((x) => x.id === s)!.label;
  }

  protected note(id: string): string {
    return this.notes()[id] ?? '';
  }

  protected setNote(id: string, value: string): void {
    this.notes.update((n) => ({ ...n, [id]: value }));
  }

  protected reject(r: AdminReport): void {
    this.act(this.api.engagement.rejectReport(r.id, this.note(r.id).trim()), 'Zgłoszenie odrzucone');
  }

  protected resolve(r: AdminReport, removeContent: boolean): void {
    const done = !removeContent ? 'Zgłoszenie rozpatrzone' : r.targetType === 'OFFER' ? 'Oferta zablokowana, zgłoszenia rozpatrzone' : 'Treść usunięta, zgłoszenia rozpatrzone';
    this.act(this.api.engagement.resolveReport(r.id, { note: this.note(r.id).trim(), removeContent }), done);
  }

  protected async remove(r: AdminReport): Promise<void> {
    const offer = r.targetType === 'OFFER';
    const ok = await this.confirm.ask({
      title: offer ? 'Zablokować ofertę?' : r.targetType === 'QUESTION' ? 'Usunąć pytanie?' : 'Usunąć opinię?',
      message: offer
        ? 'Oferta zostanie wstrzymana, a sprzedawca nie opublikuje jej ponownie, dopóki nie zdejmiesz blokady. Dostanie powiadomienie.'
        : 'Treść zostanie usunięta bezpowrotnie, a jej autor dostanie powiadomienie.',
      confirm: offer ? 'Zablokuj ofertę' : 'Usuń',
      danger: true,
    });
    if (ok) this.resolve(r, true);
  }

  protected async unblock(r: AdminReport): Promise<void> {
    const ok = await this.confirm.ask({ title: 'Odblokować ofertę?', message: 'Oferta zostanie wstrzymana, ale sprzedawca znów będzie mógł ją opublikować. Dostanie powiadomienie.', confirm: 'Odblokuj' });
    if (!ok) return;
    this.busy.set(true);
    this.api.engagement.unblockOffer(r.targetId).subscribe({
      next: () => {
        this.busy.set(false);
        this.unblocked.update((s) => new Set(s).add(r.targetId));
        this.toast.show('Blokada zdjęta');
      },
      error: (e) => {
        this.busy.set(false);
        this.toast.error(e);
      },
    });
  }

  private act(request: ReturnType<Apis['engagement']['rejectReport']>, done: string): void {
    this.busy.set(true);
    request.subscribe({
      next: () => {
        this.busy.set(false);
        this.toast.show(done);
        this.reports.reload();
      },
      error: (e) => {
        this.busy.set(false);
        this.toast.error(e);
      },
    });
  }
}
