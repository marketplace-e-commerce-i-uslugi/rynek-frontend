import { Injectable } from '@angular/core';

interface GoogleAccounts {
  id: {
    initialize(config: { client_id: string; callback: (r: { credential: string }) => void; ux_mode?: string }): void;
    renderButton(el: HTMLElement, options: Record<string, unknown>): void;
  };
}

declare global {
  interface Window {
    google?: { accounts: GoogleAccounts };
  }
}

const SCRIPT_URL = 'https://accounts.google.com/gsi/client';

/** Przycisk „Zaloguj się przez Google” (Google Identity Services). Zwraca ID token, który weryfikuje identity-service. */
@Injectable({ providedIn: 'root' })
export class GoogleIdentity {
  private script: Promise<void> | null = null;

  /** Ładuje skrypt Google raz; odrzuca, gdy się nie da (adblock, brak sieci). */
  private load(): Promise<void> {
    this.script ??= new Promise<void>((resolve, reject) => {
      if (window.google?.accounts) return resolve();
      const s = document.createElement('script');
      s.src = SCRIPT_URL;
      s.async = true;
      s.onload = () => resolve();
      s.onerror = () => {
        this.script = null;
        reject(new Error('Nie udało się załadować logowania Google.'));
      };
      document.head.appendChild(s);
    });
    return this.script;
  }

  /** Rysuje oficjalny przycisk Google w `host`; `onToken` dostaje ID token po wyborze konta. */
  async renderButton(host: HTMLElement, clientId: string, onToken: (idToken: string) => void): Promise<void> {
    await this.load();
    const accounts = window.google!.accounts;
    accounts.id.initialize({ client_id: clientId, callback: (r) => onToken(r.credential) });
    accounts.id.renderButton(host, {
      type: 'standard', theme: 'outline', size: 'large', text: 'signin_with', shape: 'rectangular', locale: 'pl',
      width: Math.min(host.clientWidth || 320, 400),
    });
  }
}
