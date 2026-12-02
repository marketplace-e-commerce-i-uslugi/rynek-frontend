import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

/** Regulamin: publiczny, statyczny. Adres kontaktowy zmieniasz w jednym miejscu (CONTACT). */
const CONTACT = 'kontakt@relay4u.eu';

@Component({
  selector: 'r-terms-page',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    h2 { margin: 24px 0 6px; }
    p, li { line-height: 1.55; }
    ul { padding-left: 20px; margin: 6px 0; }
  `,
  template: `
    <div class="page narrow" style="padding-top:24px">
      <h1 class="t-h1">Regulamin</h1>
      <p class="muted">Ostatnia zmiana: 2 grudnia 2026.</p>

      <h2 class="t-h2">1. O serwisie</h2>
      <p>
        Rynek to marketplace produktów i usług, w którym oferty pokazuje się głównie przez wideo. Serwis jest
        projektem studenckim, tworzonym na potrzeby zaliczenia. Działa w wersji testowej, bez gwarancji ciągłości,
        i zostanie wyłączony po zakończeniu semestru.
      </p>

      <h2 class="t-h2">2. Konto i role</h2>
      <ul>
        <li>Jedno konto może mieć role kupującego, usługodawcy i merchanta.</li>
        <li>Podajesz prawdziwe dane i dbasz o poufność hasła.</li>
        <li>Konto możesz usunąć w każdej chwili w ustawieniach.</li>
      </ul>

      <h2 class="t-h2">3. Zakupy i rezerwacje</h2>
      <ul>
        <li>Umowę sprzedaży lub o świadczenie usługi zawierasz ze sprzedawcą, a Rynek zapewnia miejsce i narzędzia.</li>
        <li>Nieopłacone zamówienie wygasa po 30 minutach. Rezerwacja usługi czeka na zaliczkę 10 minut.</li>
        <li>Zamówienie możesz anulować przed wysyłką. Zwrot towaru zgłaszasz w ciągu 14 dni od realizacji.</li>
        <li>Płatności w wersji testowej mogą działać na środowisku testowym operatora i nie obciążają prawdziwych środków.</li>
      </ul>

      <h2 class="t-h2">4. Zasady dla sprzedawców</h2>
      <ul>
        <li>Oferujesz tylko to, co możesz legalnie sprzedać, i opisujesz to zgodnie z prawdą.</li>
        <li>Filmy i zdjęcia, które dodajesz, są Twoje albo masz prawo je wykorzystać.</li>
        <li>Platforma pobiera prowizję od wartości sprzedanych towarów lub zaliczki, zgodnie z informacją w panelu wypłat.</li>
      </ul>

      <h2 class="t-h2">5. Treści i zachowanie</h2>
      <p>
        Nie publikujesz treści niezgodnych z prawem, wprowadzających w błąd ani obraźliwych. Możesz zgłosić treść
        przyciskiem zgłoszenia. Moderator może usunąć treść lub zablokować ofertę.
      </p>

      <h2 class="t-h2">6. Odpowiedzialność</h2>
      <p>
        Serwis udostępniamy w stanie, w jakim jest. Nie odpowiadamy za przerwy w działaniu ani utratę danych
        wynikające z charakteru wersji testowej. Nie wpływa to na uprawnienia konsumenta wynikające z przepisów.
      </p>

      <h2 class="t-h2">7. Dane osobowe</h2>
      <p>Zasady przetwarzania danych opisuje <a routerLink="/polityka-prywatnosci" class="brandc">polityka prywatności</a>.</p>

      <h2 class="t-h2">8. Kontakt i zmiany</h2>
      <p>
        Pytania i reklamacje: <a class="brandc" [href]="'mailto:' + contact">{{ contact }}</a>. O zmianie
        regulaminu informujemy na tej stronie.
      </p>
    </div>
  `,
})
export class TermsPage {
  protected readonly contact = CONTACT;
}
