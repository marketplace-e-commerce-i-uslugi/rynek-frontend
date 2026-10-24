import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { TopBar } from './top-bar';

/**
 * Układ bez nawigacji: koszyk, checkout, rezerwacja (Screen08 — „bez dolnego paska i bocznego menu, żeby nie rozpraszać”)
 * oraz logowanie i onboarding.
 */
@Component({
  selector: 'r-focus-layout',
  imports: [RouterOutlet, TopBar],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <r-top-bar [minimal]="true" />
    <main id="tresc" tabindex="-1"><router-outlet /></main>
  `,
})
export class FocusLayout {}
