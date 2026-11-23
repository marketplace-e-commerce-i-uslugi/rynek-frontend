import { Injectable, signal } from '@angular/core';
import { describeError } from './http/api-error';

export interface Toast {
  id: number;
  text: string;
  kind: 'ok' | 'error' | 'info';
}

/** Krótkie komunikaty o wyniku akcji (zawsze tekst, nie sam kolor). */
@Injectable({ providedIn: 'root' })
export class ToastService {
  private seq = 0;
  readonly toasts = signal<Toast[]>([]);

  show(text: string, kind: Toast['kind'] = 'ok'): void {
    const id = ++this.seq;
    this.toasts.update((list) => [...list, { id, text, kind }].slice(-3));
    setTimeout(() => this.dismiss(id), kind === 'error' ? 8000 : 4000);
  }

  error(error: unknown): void {
    const view = describeError(error);
    this.show(`${view.title}. ${view.detail}`, 'error');
  }

  dismiss(id: number): void {
    this.toasts.update((list) => list.filter((t) => t.id !== id));
  }
}
