import type { Observable } from 'rxjs';

/**
 * Zapisuje „komplet stanu” (PUT zastępujący całość) po jednym żądaniu naraz. Gdy poprzednie jeszcze trwa, najnowsza wartość
 * czeka, a starsze oczekujące są pomijane, bo każda wartość zawiera wszystkie zmiany do tej pory. Dzięki temu serwer
 * dostaje zapisy w kolejności kliknięć i na końcu ma stan z ostatniego, a nie z tego, które dotarło jako ostatnie.
 */
export class SerialSaver<T> {
  private busy = false;
  private waiting: { value: T } | null = null;

  constructor(
    private readonly save: (value: T) => Observable<unknown>,
    private readonly onError: (error: unknown) => void,
  ) {}

  push(value: T): void {
    if (this.busy) {
      this.waiting = { value };
      return;
    }
    this.busy = true;
    this.save(value).subscribe({
      error: (e) => {
        // Po błędzie oczekująca wartość się nie wysyła: wołający cofa widok do stanu potwierdzonego przez serwer.
        this.busy = false;
        this.waiting = null;
        this.onError(e);
      },
      complete: () => {
        this.busy = false;
        const next = this.waiting;
        this.waiting = null;
        if (next) this.push(next.value);
      },
    });
  }
}
