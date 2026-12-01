import { Injectable } from '@angular/core';

/**
 * Ustawienia czytane w czasie działania z `/config.json`, który serwuje nginx ze zmiennych środowiskowych kontenera
 * (dzięki temu obraz frontendu nie zależy od środowiska i klucze zmienia się bez przebudowy). Brak pliku (np. `ng serve`)
 * oznacza wartości puste: logowanie Google działa wtedy na symulatorze identity-service.
 */
@Injectable({ providedIn: 'root' })
export class RuntimeConfig {
  /** Client ID z Google Cloud Console; pusty: logowanie Google przez symulator. */
  googleClientId = '';

  async load(): Promise<void> {
    try {
      const res = await fetch('/config.json', { cache: 'no-store' });
      // Serwer deweloperski odpowiada na nieznane ścieżki stroną główną (HTML), więc sprawdzamy typ.
      if (!res.ok || !(res.headers.get('content-type') ?? '').includes('json')) return;
      const data = (await res.json()) as { googleClientId?: unknown };
      this.googleClientId = typeof data.googleClientId === 'string' ? data.googleClientId.trim() : '';
    } catch {
      // Bez konfiguracji działamy na wartościach domyślnych.
    }
  }
}
