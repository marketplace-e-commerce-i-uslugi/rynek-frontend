import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

export type IconName =
  | 'home' | 'play' | 'users' | 'chat' | 'user' | 'search' | 'filter' | 'cart' | 'heart' | 'star' | 'plus' | 'chart'
  | 'phone' | 'calendar' | 'check' | 'bell' | 'playfill' | 'box' | 'video' | 'image' | 'pin' | 'send' | 'chevron'
  | 'back' | 'shield' | 'menu' | 'close' | 'truck' | 'card' | 'store' | 'tool' | 'like' | 'comment' | 'share' | 'more'
  | 'attach' | 'edit' | 'trash' | 'settings' | 'moon' | 'flag' | 'logout';

/**
 * Ikona liniowa design systemu (klasy .ic.<nazwa> w styles/icons.css). Zawsze dekoracyjna (aria-hidden):
 * kontrolka z ikoną musi mieć dostępną nazwę (tekst lub aria-label) — zasada z README design systemu.
 */
@Component({
  selector: 'r-icon',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { style: 'display:contents' },
  template: `<i [class]="classes()" aria-hidden="true"></i>`,
})
export class Icon {
  readonly name = input.required<IconName>();
  readonly size = input<14 | 16 | 20 | 24 | 28>(24);
  /** Dodatkowe klasy koloru: brandc, muted, star, dangerc. */
  readonly tone = input<string>('');

  protected readonly classes = computed(() => {
    const size = this.size() === 24 ? '' : ` s${this.size()}`;
    return `ic ${this.name()}${size}${this.tone() ? ' ' + this.tone() : ''}`;
  });
}
