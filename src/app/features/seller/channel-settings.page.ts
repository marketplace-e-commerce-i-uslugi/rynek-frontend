import { ChangeDetectionStrategy, Component, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Observable, switchMap } from 'rxjs';
import { apiResource } from '../../core/api/api-resource';
import { Apis } from '../../core/api/apis';
import type { BusinessDetails, Media, MediaPurpose } from '../../core/api/models';
import { AuthStore } from '../../core/auth/auth.store';
import { ToastService } from '../../core/toast.service';
import { StateView } from '../../ui/state-view';

/**
 * Ustawienia kanału (channel-service): utworzenie (POST /channels), nazwa i opis (PATCH), awatar i baner (PUT /avatar, /banner
 * z mediaId z media-service), dane firmy (PUT /business-details), weryfikacja (POST/GET /verification), podgląd „O nas”.
 */
@Component({
  selector: 'r-channel-settings-page',
  imports: [FormsModule, StateView],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page narrow">
      <h1 class="t-h1" style="margin-bottom:12px">Kanał</h1>
      @if (!channelId()) {
        <form class="r-card" (ngSubmit)="create()">
          <p class="t-cap" style="margin-bottom:10px">Kanał to Twoja tożsamość na Rynku: baner, awatar, filmy i oferty.</p>
          <label class="r-field" style="display:block"><span class="r-label">Nazwa kanału</span><span class="r-input"><input name="cn" [ngModel]="name()" (ngModelChange)="name.set($event)" required /></span></label>
          <label class="r-field" style="display:block"><span class="r-label">Adres (handle)</span><span class="r-input">&#64;<input name="ch" [ngModel]="handle()" (ngModelChange)="handle.set($event)" required /></span></label>
          <button type="submit" class="r-btn" [disabled]="!name().trim() || !handle().trim()">Utwórz kanał</button>
        </form>
      } @else {
        <r-state [res]="channel">
          <form class="r-card" (ngSubmit)="saveBasics()">
            <label class="r-field" style="display:block"><span class="r-label">Nazwa kanału</span><span class="r-input"><input name="n" [ngModel]="name()" (ngModelChange)="name.set($event)" /></span></label>
            <label class="r-field" style="display:block"><span class="r-label">Opis</span><span class="r-input area"><textarea name="d" [ngModel]="description()" (ngModelChange)="description.set($event)"></textarea></span></label>
            <div class="g2">
              <label class="r-field"><span class="r-label">Telefon kontaktowy</span><span class="r-input"><input name="p" [ngModel]="phone()" (ngModelChange)="phone.set($event)" autocomplete="tel" /></span></label>
              <label class="r-field"><span class="r-label">E-mail kontaktowy</span><span class="r-input"><input name="e" [ngModel]="email()" (ngModelChange)="email.set($event)" type="email" /></span></label>
            </div>
            <button type="submit" class="r-btn sm">Zapisz</button>
          </form>

          <div class="r-card" style="margin-top:12px">
            <h2 class="t-h3">Awatar i baner</h2>
            <p class="t-cap">Awatar kwadratowy, baner min. 1920×320.</p>
            <div class="row wrap-row" style="margin-top:8px">
              <label class="r-btn sm secondary" style="cursor:pointer">Zmień awatar<input type="file" accept="image/*" class="sr-only" (change)="upload($event, 'AVATAR')" /></label>
              <label class="r-btn sm secondary" style="cursor:pointer">Zmień baner<input type="file" accept="image/*" class="sr-only" (change)="upload($event, 'BANNER')" /></label>
            </div>
          </div>

          <form class="r-card" style="margin-top:12px" (ngSubmit)="saveBusiness()">
            <h2 class="t-h3" style="margin-bottom:8px">Dane firmy</h2>
            <label class="r-field" style="display:block"><span class="r-label">Nazwa firmy</span><span class="r-input"><input name="cn2" [ngModel]="business().companyName" (ngModelChange)="patchBusiness({ companyName: $event })" /></span></label>
            <div class="g2">
              <label class="r-field"><span class="r-label">NIP</span><span class="r-input"><input name="nip" [ngModel]="business().nip" (ngModelChange)="patchBusiness({ nip: $event })" inputmode="numeric" /></span></label>
              <label class="r-field"><span class="r-label">Adres rejestrowy</span><span class="r-input"><input name="ra" [ngModel]="business().registeredAddress" (ngModelChange)="patchBusiness({ registeredAddress: $event })" /></span></label>
            </div>
            <button type="submit" class="r-btn sm">Zapisz dane firmy</button>
          </form>

          <div class="r-card" style="margin-top:12px">
            <div class="row"><h2 class="t-h3 grow">Weryfikacja sprzedawcy</h2><span class="r-status" [class.ok]="verification() === 'VERIFIED'" [class.warn]="verification() === 'PENDING'">{{ verificationLabel() }}</span></div>
            <p class="t-cap">Znak weryfikacji pojawia się przy nazwie kanału i w każdej karcie oferty.</p>
            @if (verification() !== 'VERIFIED') {
              <label class="r-btn sm" style="margin-top:8px;cursor:pointer">Wyślij dokumenty<input type="file" accept="image/*,application/pdf" class="sr-only" (change)="verify($event)" /></label>
            }
          </div>
        </r-state>
      }
    </div>
  `,
})
export class ChannelSettingsPage {
  private readonly api = inject(Apis);
  private readonly auth = inject(AuthStore);
  private readonly toast = inject(ToastService);
  protected readonly channelId = () => this.auth.user()?.channelId ?? null;
  protected readonly verification = signal<string>('NONE');
  // Sygnały, nie zwykłe pola: dane przychodzą asynchronicznie, a widok (zoneless, OnPush) odświeża się tylko po zmianie sygnału.
  protected readonly name = signal('');
  protected readonly handle = signal('');
  protected readonly description = signal('');
  protected readonly phone = signal('');
  protected readonly email = signal('');
  protected readonly business = signal<BusinessDetails>({ companyName: '', nip: '', registeredAddress: '' });

  protected readonly channel = apiResource({ params: () => this.channelId() ?? undefined, stream: ({ params }) => this.api.channel.getChannel(params) });
  private readonly about = apiResource({ params: () => this.channelId() ?? undefined, stream: ({ params }) => this.api.channel.getAbout(params) });
  private readonly status = apiResource({ params: () => this.channelId() ?? undefined, stream: ({ params }) => this.api.channel.getVerificationStatus(params) });

  constructor() {
    effect(() => {
      const c = this.channel.value();
      if (!c) return;
      this.name.set(c.name);
      this.description.set(c.description);
    });
    effect(() => {
      const a = this.about.value();
      if (!a) return;
      this.phone.set(a.phone ?? '');
      this.email.set(a.email ?? '');
      if (a.company) this.business.set({ ...a.company });
    });
    effect(() => this.verification.set(this.status.value()?.status ?? 'NONE'));
  }

  protected verificationLabel(): string {
    return { NONE: 'Niezweryfikowany', PENDING: 'W weryfikacji', VERIFIED: 'Zweryfikowany', REJECTED: 'Odrzucony' }[this.verification()] ?? '';
  }

  protected patchBusiness(change: Partial<BusinessDetails>): void {
    this.business.update((b) => ({ ...b, ...change }));
  }

  protected create(): void {
    this.api.channel.createChannel({ name: this.name().trim(), handle: this.handle().trim().replace(/^@/, '') }).subscribe({
      next: () => (this.toast.show('Kanał utworzony'), this.auth.loadMe().subscribe({ error: () => undefined })),
      error: (e) => this.toast.error(e),
    });
  }

  protected saveBasics(): void {
    this.api.channel.updateChannel(this.channelId()!, { name: this.name(), description: this.description(), phone: this.phone(), email: this.email() }).subscribe({ next: () => this.toast.show('Kanał zapisany'), error: (e) => this.toast.error(e) });
  }

  protected saveBusiness(): void {
    this.api.channel.setBusinessDetails(this.channelId()!, this.business()).subscribe({ next: () => this.toast.show('Dane firmy zapisane'), error: (e) => this.toast.error(e) });
  }

  private uploadFile(file: File, purpose: MediaPurpose): Observable<Media> {
    return this.api.media.createUpload({ purpose, fileName: file.name, contentType: file.type, sizeBytes: file.size }).pipe(
      // Prawdziwy backend zwraca podpisany URL S3: plik idzie tam PUT-em, potem /complete. Mock zwraca pusty URL.
      switchMap((ticket) => (ticket.uploadUrl ? fetch(ticket.uploadUrl, { method: 'PUT', body: file }).then(() => ticket) : Promise.resolve(ticket))),
      switchMap((ticket) => this.api.media.completeUpload(ticket.uploadId)),
    );
  }

  protected upload(event: Event, purpose: 'AVATAR' | 'BANNER'): void {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) return;
    this.uploadFile(file, purpose)
      .pipe(switchMap((m) => (purpose === 'AVATAR' ? this.api.channel.setAvatar(this.channelId()!, m.id) : this.api.channel.setBanner(this.channelId()!, m.id))))
      .subscribe({ next: () => this.toast.show(purpose === 'AVATAR' ? 'Awatar zmieniony' : 'Baner zmieniony'), error: (e) => this.toast.error(e) });
  }

  protected verify(event: Event): void {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) return;
    this.uploadFile(file, 'KYC_DOCUMENT')
      .pipe(switchMap((m) => this.api.channel.requestVerification(this.channelId()!, [m.id])))
      .subscribe({ next: (r) => (this.verification.set(r.status), this.toast.show('Dokumenty wysłane do weryfikacji')), error: (e) => this.toast.error(e) });
  }
}
