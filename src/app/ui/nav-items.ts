import type { IconName } from './icon';

export interface NavItem {
  label: string;
  icon: IconName;
  link: string;
  exact?: boolean;
}

/** Pięć miejsc nawigacji głównej w stałej kolejności — identycznie na mobile (dolny pasek) i web (boczne menu). */
export const MAIN_NAV: NavItem[] = [
  { label: 'Start', icon: 'home', link: '/', exact: true },
  { label: 'Shorts', icon: 'play', link: '/shorts' },
  { label: 'Obserwowane', icon: 'users', link: '/obserwowane' },
  { label: 'Wiadomości', icon: 'chat', link: '/wiadomosci' },
  { label: 'Profil', icon: 'user', link: '/profil' },
];

/** Menu panelu sprzedawcy (Screen09). */
export const SELLER_NAV: NavItem[] = [
  { label: 'Przegląd', icon: 'chart', link: '/sprzedawca', exact: true },
  { label: 'Oferty', icon: 'box', link: '/sprzedawca/oferty' },
  { label: 'Zamówienia', icon: 'cart', link: '/sprzedawca/zamowienia' },
  { label: 'Rezerwacje', icon: 'calendar', link: '/sprzedawca/rezerwacje' },
  { label: 'Filmy', icon: 'video', link: '/sprzedawca/filmy' },
  { label: 'Statystyki', icon: 'chart', link: '/sprzedawca/statystyki' },
  { label: 'Opinie', icon: 'star', link: '/sprzedawca/opinie' },
  { label: 'Wypłaty', icon: 'card', link: '/sprzedawca/wyplaty' },
  { label: 'Kanał', icon: 'store', link: '/sprzedawca/kanal' },
  { label: 'Wiadomości', icon: 'chat', link: '/wiadomosci' },
];
