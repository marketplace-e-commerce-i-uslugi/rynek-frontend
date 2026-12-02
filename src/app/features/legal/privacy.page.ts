import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

/** Polityka prywatności: publiczna, statyczna. Adres kontaktowy zmieniasz w jednym miejscu (CONTACT). */
const CONTACT = 'kontakt@relay4u.eu';

@Component({
  selector: 'r-privacy-page',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    h2 { margin: 24px 0 6px; }
    p, li { line-height: 1.55; }
    ul { padding-left: 20px; margin: 6px 0; }
  `,
  template: `
    <div class="page narrow" style="padding-top:24px">
      <h1 class="t-h1">Polityka prywatności</h1>
      <p class="muted">Ostatnia zmiana: 2 grudnia 2026.</p>

      <h2 class="t-h2">Kim jesteśmy</h2>
      <p>
        Rynek to marketplace produktów i usług, w którym oferty pokazuje się głównie przez wideo. To projekt
        studencki, tworzony na potrzeby zaliczenia, a nie usługa komercyjna. Administratorem danych jest autor projektu.
        Kontakt: <a class="brandc" [href]="'mailto:' + contact">{{ contact }}</a>.
      </p>

      <h2 class="t-h2">Jakie dane przetwarzamy</h2>
      <ul>
        <li>Konto: imię lub nazwa, adres e-mail, hasło (zapisane jako skrót, nigdy w postaci jawnej), numer telefonu, jeśli go zweryfikujesz.</li>
        <li>Zakupy i usługi: adresy dostawy, zamówienia, rezerwacje, wiadomości w rozmowach, opinie i pytania.</li>
        <li>Kanał sprzedawcy: nazwa, opis, awatar, baner i pliki, które sam wgrasz.</li>
        <li>Korzystanie z serwisu: wyświetlenia ofert, otwarcia kart, oglądanie filmów i dodania do koszyka. Służą statystykom sprzedawcy i kolejności ofert.</li>
      </ul>

      <h2 class="t-h2">Po co i na jakiej podstawie</h2>
      <p>
        Dane przetwarzamy, żeby prowadzić konto, realizować zamówienia i rezerwacje, rozliczać płatności, wysyłać
        wiadomości dotyczące konta (np. reset hasła) oraz pokazywać statystyki sprzedawcom. Podstawą jest wykonanie
        umowy o świadczenie usługi serwisu oraz, w przypadku statystyk i bezpieczeństwa, nasz uzasadniony interes.
      </p>

      <h2 class="t-h2">Komu przekazujemy dane</h2>
      <ul>
        <li>Stripe: obsługa płatności kartą, BLIK i przelewem. Danych karty nie widzimy ani nie przechowujemy.</li>
        <li>Resend: wysyłka wiadomości e-mail.</li>
        <li>Google: logowanie kontem Google, jeśli je wybierzesz.</li>
        <li>TikTok: połączenie konta sprzedawcy (opis poniżej).</li>
        <li>Microsoft Azure: hosting serwisu w centrum danych w Szwecji (Unia Europejska).</li>
        <li>Sprzedawca lub kupujący: imię, adres dostawy i dane zamówienia w zakresie potrzebnym do realizacji transakcji.</li>
      </ul>

      <h2 class="t-h2">Połączenie z TikTok</h2>
      <p>
        Sprzedawca może połączyć swoje konto TikTok z kanałem w Rynku. Po Twojej zgodzie na stronie TikToka
        pobieramy wyłącznie podstawowe informacje o profilu (identyfikator, nazwa, awatar) oraz listę Twoich filmów
        (uprawnienia <em>user.info.basic</em> i <em>video.list</em>). Filmy służą do przypisania ich do Twoich ofert
        oraz do pokazania na kanale i w Shorts. Niczego nie publikujemy na Twoim koncie TikTok i nie mamy dostępu do Twojej
        skrzynki ani wiadomości.
      </p>
      <p>
        Tokeny dostępu przechowujemy w postaci zaszyfrowanej i używamy ich tylko do odświeżania listy filmów.
        Połączenie możesz w każdej chwili odłączyć w panelu sprzedawcy (Filmy) albo w ustawieniach konta TikTok
        (Bezpieczeństwo i uprawnienia). Po odłączeniu usuwamy zapisane tokeny.
      </p>

      <h2 class="t-h2">Jak długo przechowujemy dane</h2>
      <p>
        Dane konta przechowujemy do momentu jego usunięcia. Usunięcie konta anonimizuje Twoje dane osobowe i
        unieważnia sesje. Dane zamówień mogą zostać zachowane tak długo, jak wymagają tego przepisy księgowe i
        ewentualne roszczenia. Ponieważ to projekt studencki, całe środowisko zostanie wyłączone, a dane usunięte
        po zakończeniu semestru.
      </p>

      <h2 class="t-h2">Twoje prawa</h2>
      <p>
        Masz prawo dostępu do danych, ich sprostowania, usunięcia, ograniczenia przetwarzania, przenoszenia oraz
        sprzeciwu. Możesz też wnieść skargę do Prezesa Urzędu Ochrony Danych Osobowych. Aby skorzystać z praw,
        napisz na <a class="brandc" [href]="'mailto:' + contact">{{ contact }}</a>. Konto usuniesz samodzielnie w
        <a routerLink="/profil/ustawienia" class="brandc">ustawieniach</a>.
      </p>

      <h2 class="t-h2">Pliki cookie i pamięć przeglądarki</h2>
      <p>
        Używamy pamięci przeglądarki tylko do działania serwisu: utrzymania logowania i zapamiętania motywu.
        Nie stosujemy reklamowych plików cookie ani zewnętrznych narzędzi śledzących.
      </p>

      <p style="margin-top:24px"><a routerLink="/regulamin" class="brandc" style="font-weight:700">Regulamin</a></p>
    </div>
  `,
})
export class PrivacyPage {
  protected readonly contact = CONTACT;
}
