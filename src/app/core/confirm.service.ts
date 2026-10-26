import { Injectable, signal } from '@angular/core';

export interface ConfirmRequest {
  title: string;
  message?: string;
  /** Etykieta przycisku zgody, np. „Usuń”. */
  confirm: string;
  /** Etykieta rezygnacji; domyślnie „Anuluj”. */
  cancel?: string;
  danger?: boolean;
}

interface Pending extends ConfirmRequest {
  resolve: (ok: boolean) => void;
}

/**
 * Pytanie o potwierdzenie w oknie aplikacji (`<r-confirm>` w korzeniu) zamiast natywnego `confirm()`,
 * które blokuje stronę. Nowe pytanie odrzuca poprzednie, jeśli ktoś go nie zamknął.
 */
@Injectable({ providedIn: 'root' })
export class ConfirmService {
  readonly pending = signal<Pending | null>(null);

  ask(request: ConfirmRequest): Promise<boolean> {
    this.pending()?.resolve(false);
    return new Promise((resolve) => this.pending.set({ ...request, resolve }));
  }

  answer(ok: boolean): void {
    const p = this.pending();
    if (!p) return;
    this.pending.set(null);
    p.resolve(ok);
  }
}
