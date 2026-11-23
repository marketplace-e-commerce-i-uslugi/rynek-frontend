# rynek-frontend

Aplikacja webowa platformy **Rynek**: Angular 22 (standalone, Signals, zoneless), bez bibliotek UI. Wygląd 1:1 z design systemem z `rynek-docs`.

> Status: **komplet ekranów połączonych ze wszystkimi mikroserwisami**. Backend to na razie szkielety (501), więc większość danych pochodzi z mocków. Każdy ekran przejdzie na prawdziwe dane, gdy odpowiedni endpoint zacznie działać.

## Uruchomienie

```bash
npm install
npm start            # http://localhost:4200, /api i /ws przez proxy do api-gateway :8080
npm test             # Vitest: formatowanie, interceptor mocków, pokrycie 180 endpointów
npm run build        # build produkcyjny (tryb API: live)
```

Backend nie musi działać. Bez gatewaya albo serwisu frontend od razu używa danych przykładowych.

## Tryby danych

| Tryb | Zachowanie |
|---|---|
| `auto` (domyślny w dev) | Najpierw prawdziwe API. Przy `501`, `502`, `503`, `504` albo braku połączenia odpowiada mock. |
| `mock` | Tylko dane przykładowe, bez wywołań backendu. |
| `live` (produkcja) | Tylko prawdziwe API. Niezaimplementowane funkcje pokazują „Funkcja jeszcze niedostępna”. |

Plakietka **„Dane przykładowe · N”** w nagłówku pokazuje, które endpointy na bieżącym ekranie obsłużył mock i z jakiego powodu. Przy każdym podany jest serwis oraz przyczyna: 501 albo serwis niedostępny. Z plakietki przełączysz też tryb, a wybór zostaje zapamiętany w przeglądarce.

**Jak tego używać przy budowie backendu:** zaimplementuj endpoint, uruchom serwis i gateway, a potem otwórz ekran. Endpoint znika z listy na plakietce, a ekran pokazuje prawdziwe dane. Gdy kontrakt się nie zgadza, ekran pokazuje błąd. Tryb `live` pokazuje, czego jeszcze brakuje.

Mocki trzymają stan w pamięci karty: koszyk, zamówienia, czat, rezerwacje, obserwowanie. Całe ścieżki da się przeklikać. Stan znika po przeładowaniu strony. W trybie przykładowym logowanie przyjmuje dowolne dane, a użytkownik testowy ma role kupującego, merchanta i usługodawcy.

## Struktura

```
src/styles/             tokens.css (kopia z design systemu), base.css (klasy r-*), icons.css (.ic.*)
src/app/core/api/       16 klientów (po jednym na mikroserwis), models/ (szkice kontraktów), endpoint-manifest.ts
src/app/core/mock/      mock-db.ts (dane z makiet), handlers/ (handler dla każdego endpointu), mock-registry.ts
src/app/core/http/      mock.interceptor.ts, idempotency, Accept-Language, api-error (RFC 7807 → komunikat PL)
src/app/core/auth/      AuthStore (JWT, odświeżanie), guardy: zalogowany, sprzedawca
src/app/core/format/    ceny „1 150,00 zł”, „od 35 zł/m²”, „4,9 (128)”, „12,4 tys.”, „pt., 23 paź.”
src/app/core/realtime/  STOMP /ws/chat (czat na żywo; bez serwera czat działa przez REST)
src/app/ui/             komponenty design systemu: OfferTile (OfferCard + ServiceCard), ShortTile, StatTile,
                        BookingCalendar, FilterPanel, ChannelHeader, SideNav, BottomNav, ChatBubble, Cover, …
src/app/layout/         Shell (SideNav/BottomNav), FocusLayout (checkout, logowanie), TopBar
src/app/features/       ekrany (tabela niżej)
```

Nazwy metod klientów odpowiadają metodom kontrolerów Javy, np. `CatalogApi.getOffer` ↔ `OffersController.getOffer`. Pełne mapowanie jest w `endpoint-manifest.ts` (pole `java`).

## Ekrany i serwisy

| Trasa | Ekran | Mikroserwisy |
|---|---|---|
| `/` | Start: chipy, feed, półka Shorts | feed, analytics |
| `/shorts` | Pionowy odtwarzacz z „Kup teraz” | feed, tiktok-integration, engagement, channel, cart |
| `/obserwowane` | Kanały i nowe oferty | channel, feed |
| `/szukaj` | Wyniki, filtry, podpowiedzi, historia, zapisane | search, catalog |
| `/oferta/:id` | Produkt lub usługa (kalendarz), pytania, opinie, „Następne” | catalog, tiktok-integration, engagement, channel, feed, cart, chat, identity, shipping, booking, analytics |
| `/kanal/:handle` | Kanał: Oferty / Filmy / Opinie / O nas | channel, catalog, tiktok-integration, engagement, chat |
| `/wiadomosci/:id?` | Czat: lista + wątek, propozycja ceny, załączniki | chat, media |
| `/koszyk`, `/zamowienie`, `/rezerwacja/:id` | Koszyk, dostawa, płatność BLIK, rezerwacja z zaliczką | cart, shipping, identity, order, payment, booking |
| `/profil/…` | Zamówienia, rezerwacje, zapisane, adresy, ustawienia | identity, order, booking, engagement, shipping, notification |
| `/admin/zgloszenia` | Moderacja zgłoszeń treści (tylko rola ADMIN; wejście z profilu) | engagement |
| `/powiadomienia` | Dzwonek | notification |
| `/logowanie`, `/rejestracja`, `/haslo`, `/witaj` | Konto i onboarding | identity, catalog, search |
| `/sprzedawca/…` | Panel: przegląd, oferty, zamówienia, rezerwacje i dostępność, filmy i TikTok, statystyki, opinie, wypłaty, kanał | analytics, catalog, order, shipping, payment, booking, tiktok-integration, engagement, channel, media |
| `/sprzedawca/oferta/nowa` | Kreator oferty (3 kroki, autozapis szkicu) | catalog, media, tiktok-integration |

**Pokrycie:** 180 publicznych endpointów (165 z dokumentu architektury plus lista sesji i wylogowanie z pozostałych urządzeń w identity, lista przychodów z prowizją w payment oraz odrzucenie zwrotu w order-service, przyjęcie proponowanego terminu w booking-service, odczyt rachunku do wypłat w payment-service oraz w identity odczyt preferencji i sprawdzenie, czy oferta jest zapisana, a w engagement cztery endpointy moderacji zgłoszeń dla roli ADMIN). Poza frontendem zostają `/internal/**`, webhooki dostawców i `GET /tiktok/callback`, czyli redirect OAuth obsługiwany przez backend. Test `endpoint-manifest.spec.ts` sprawdza dwie rzeczy:
- każda pozycja manifestu wysyła dokładnie swoją metodę i ścieżkę;
- każda ma handler mocka.

## Zasady (z design systemu)

- Teksty po polsku, na „Ty”, przyciski zaczynają się czasownikiem.
- Najwyżej jeden przycisk `accent` na ekranie, tylko do zakupu lub rezerwacji.
- Kolory tylko z tokenów. Motyw jasny i ciemny ustawia `data-theme` na `<html>`.
- Dostępność:
  - pola dotykowe co najmniej 48 px;
  - fokus 3 px;
  - stany zawsze opisane tekstem;
  - ikony z `aria-hidden`, a kontrolki z nazwą dostępną.
- Układ: SideNav 232 px (zwinięty do ikon poniżej 1100 px), BottomNav poniżej 800 px, feed w 1–4 kolumnach.
