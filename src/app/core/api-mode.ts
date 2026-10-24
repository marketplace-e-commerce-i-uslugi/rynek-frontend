import { computed, Injectable, signal } from '@angular/core';
import { environment } from '../../environments/environment';
import type { ApiMode } from '../../environments/environment.model';

const STORAGE_KEY = 'rynek.apiMode';

function readStored(): ApiMode | null {
  try {
    const v = localStorage.getItem(STORAGE_KEY);
    return v === 'auto' || v === 'mock' || v === 'live' ? v : null;
  } catch {
    return null;
  }
}

/**
 * Tryb danych: 'auto' (prawdziwe API z fallbackiem na mock przy 501 / niedziałającym serwisie), 'mock', 'live'.
 * Domyślny z environment; użytkownik może go przełączyć z plakietki „Dane przykładowe” (zapamiętywane w przeglądarce).
 * W buildzie produkcyjnym przełącznik jest zablokowany na 'live'.
 */
@Injectable({ providedIn: 'root' })
export class ApiModeService {
  readonly switchable = !environment.production;
  private readonly _mode = signal<ApiMode>(this.switchable ? (readStored() ?? environment.apiMode) : environment.apiMode);
  readonly mode = this._mode.asReadonly();
  readonly usesMocks = computed(() => this._mode() !== 'live');

  set(mode: ApiMode): void {
    if (!this.switchable) return;
    this._mode.set(mode);
    try {
      localStorage.setItem(STORAGE_KEY, mode);
    } catch {
      /* brak dostępu do localStorage — tryb działa do odświeżenia strony */
    }
  }
}
