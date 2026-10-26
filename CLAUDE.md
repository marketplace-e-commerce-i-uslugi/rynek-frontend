# rynek-frontend

Angular 22 (standalone, Signals, zoneless, Vitest) dla platformy **Rynek**. Opis trybów danych, struktury i mapy ekranów jest w `README.md`.

## Zasady pracy w tym repo

- **Nowy lub zmieniony endpoint:** zaktualizuj w jednym kroku cztery miejsca:
  1. klienta w `core/api/<serwis>.api.ts`;
  2. typy w `core/api/models/`;
  3. pozycję w `core/api/endpoint-manifest.ts`;
  4. handler w `core/mock/handlers/`.

  `npm test` wychwyci brakujące elementy.
- **Dane w ekranach:** `apiResource({ params, stream })` z `core/api/api-resource.ts` + `<r-state [res]>`. Nie używaj `rxResource` wprost: w stanie błędu jego `value()` rzuca wyjątek, a treść `<r-state>` jest liczona zawsze, więc ekran zostaje na „Ładowanie…”. Pola formularzy wypełniane danymi z API trzymaj w sygnałach (`[ngModel]="x()" (ngModelChange)="x.set($event)"`). Komponent `<r-state>` obsługuje ładowanie, błąd, „Funkcja jeszcze niedostępna” i pusty wynik. Akcje: `subscribe` z `ToastService.show/error`.
- **Potwierdzenia:** `ConfirmService.ask({title, message, confirm, danger})` (okno `<r-confirm>` w korzeniu), nigdy natywne `confirm()`, które blokuje stronę. Formularz z niezapisanymi zmianami implementuje `LeaveGuarded`, rejestruje się w `LeaveConfirmation` (żeby „Wstecz” w `<r-page-header>` pytało przed cofnięciem historii) i dostaje w trasie `canDeactivate: [unsavedChangesGuard]`. Nagłówek podaje `fallback` na wypadek wejścia z zewnątrz.
- **Pliki:** wyłącznie `api.media.upload(file, purpose)`. Deklaracja, `PUT` pliku pod podpisany URL i potwierdzenie idą razem. `PUT` celowo nie przechodzi przez `HttpClient`, bo interceptor dodałby nagłówek `Authorization`.
- **Style:** klasy design systemu z `src/styles/base.css` (`r-btn`, `r-chip`, `r-card`…). Kolory tylko przez tokeny `var(--…)`. Style komponentu trzymaj krótko, bo budżet wynosi 6 kB.
- **Formatowanie:** wyłącznie `core/format` (pipes `money`, `priceFrom`, `rating`, `compact`, `shortDate`…). Kwoty z API są w groszach.
- **Teksty:** po polsku, na „Ty”, bez wykrzykników i emoji. Jeden przycisk `accent` na ekran.
- **Nazewnictwo:** pliki `*.page.ts` dla ekranów i komponenty bez sufiksu (`OfferTile`), prefiks selektora `r-`.
- **Backend:** wszystko idzie przez gateway (`/api/v1`, proxy w `proxy.conf.json`). Nie wołaj serwisów bezpośrednio po porcie.
- **Mocki:** odzwierciedlają zamierzony kontrakt, a nie zastępują backendu. Logikę biznesową pisz w serwisach Javy.
