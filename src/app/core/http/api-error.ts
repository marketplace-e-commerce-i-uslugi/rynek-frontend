import { HttpErrorResponse } from '@angular/common/http';
import type { Problem } from '../api/models';

export interface ApiErrorView {
  title: string;
  detail: string;
  /** Backend zwrócił 501 — endpoint istnieje, ale nie ma jeszcze logiki. */
  notImplemented: boolean;
  status: number;
}

/** Zamienia błąd HTTP (RFC 7807) na komunikat po polsku do pokazania w interfejsie. */
export function describeError(error: unknown): ApiErrorView {
  if (!(error instanceof HttpErrorResponse)) {
    return { title: 'Coś poszło nie tak', detail: 'Spróbuj ponownie za chwilę.', notImplemented: false, status: 0 };
  }
  const problem = (typeof error.error === 'object' && error.error ? error.error : null) as Partial<Problem> | null;
  const status = error.status;
  switch (status) {
    case 0:
    case 502:
    case 503:
    case 504:
      return { title: 'Serwis jest niedostępny', detail: 'Sprawdź, czy api-gateway i serwis działają, i spróbuj ponownie.', notImplemented: false, status };
    case 501:
      return { title: 'Funkcja jeszcze niedostępna', detail: 'Ten endpoint istnieje, ale nie ma jeszcze implementacji.', notImplemented: true, status };
    case 400:
    case 422:
      return { title: 'Sprawdź dane', detail: problem?.detail ?? 'Formularz zawiera błędy.', notImplemented: false, status };
    case 401:
      return { title: 'Zaloguj się', detail: 'Ta funkcja wymaga zalogowania.', notImplemented: false, status };
    case 403:
      return { title: 'Brak dostępu', detail: problem?.detail ?? 'Nie masz uprawnień do tej operacji.', notImplemented: false, status };
    case 404:
      return { title: 'Nie znaleźliśmy tego', detail: problem?.detail ?? 'Zasób nie istnieje lub został usunięty.', notImplemented: false, status };
    case 409:
      return { title: 'Nie udało się zapisać', detail: problem?.detail ?? 'Dane zmieniły się w międzyczasie. Odśwież stronę.', notImplemented: false, status };
    case 429:
      return { title: 'Za dużo zapytań', detail: 'Wysyłasz zapytania zbyt szybko. Odczekaj chwilę i spróbuj ponownie.', notImplemented: false, status };
    default:
      return { title: 'Coś poszło nie tak', detail: problem?.detail ?? `Błąd serwera (${status}).`, notImplemented: false, status };
  }
}
