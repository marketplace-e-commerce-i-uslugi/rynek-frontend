import type { Money } from '../api/models';

/**
 * Formatowanie zgodne z rynek-docs/design-system/README.md („Treść i język”).
 * Własna implementacja zamiast Intl: Intl dla pl-PL nie grupuje liczb czterocyfrowych (1150 zamiast 1 150).
 */

/** Twarda spacja — separator tysięcy i odstęp przed „zł”. */
export const NBSP = ' ';

const MONTHS = ['sty', 'lut', 'mar', 'kwi', 'maj', 'cze', 'lip', 'sie', 'wrz', 'paź', 'lis', 'gru'];
const WEEKDAYS = ['nd.', 'pn.', 'wt.', 'śr.', 'czw.', 'pt.', 'sob.'];

function groupThousands(digits: string): string {
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, NBSP);
}

/** 38900 gr → „389,00 zł”; 115000 → „1 150,00 zł”. */
export function formatMoney(money: Money | null | undefined, opts: { decimals?: boolean } = {}): string {
  if (!money) return '';
  const negative = money.amount < 0;
  const abs = Math.abs(Math.round(money.amount));
  const zl = groupThousands(String(Math.floor(abs / 100)));
  const gr = String(abs % 100).padStart(2, '0');
  const value = opts.decimals === false && gr === '00' ? zl : `${zl},${gr}`;
  return `${negative ? '−' : ''}${value}${NBSP}zł`;
}

/** Cena usługi: „od 35 zł/m²”, „od 45 zł/godz.” (bez groszy, gdy są zerowe). */
export function formatPriceFrom(money: Money | null | undefined, unit?: string | null): string {
  if (!money) return '';
  const base = formatMoney(money, { decimals: false });
  return `od ${base}${unit ? `/${unit}` : ''}`;
}

/** 12400 → „12,4 tys.”; 1200 → „1,2 tys.”; 980 → „980”; 2 300 000 → „2,3 mln”. */
export function formatCompact(value: number | null | undefined): string {
  if (value === null || value === undefined) return '';
  const abs = Math.abs(value);
  const one = (n: number) => {
    const rounded = Math.round(n * 10) / 10;
    return (Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1)).replace('.', ',');
  };
  if (abs >= 1_000_000) return `${one(value / 1_000_000)}${NBSP}mln`;
  if (abs >= 1_000) return `${one(value / 1_000)}${NBSP}tys.`;
  return String(value);
}

/** Pełna liczba z grupowaniem: 18420 → „18 420”. */
export function formatNumber(value: number | null | undefined): string {
  if (value === null || value === undefined) return '';
  return (value < 0 ? '−' : '') + groupThousands(String(Math.abs(Math.round(value))));
}

/** Ocena: „4,9 (128)”, „4,9 (1,2 tys.)”. Gwiazdka bez liczby jest niedozwolona, więc zawsze z licznością. */
export function formatRating(average: number | null | undefined, count: number | null | undefined): string {
  if (average === null || average === undefined) return 'Brak opinii';
  return `${average.toFixed(1).replace('.', ',')} (${formatCompact(count ?? 0)})`;
}

function toDate(value: string | Date): Date {
  return value instanceof Date ? value : new Date(value);
}

/** „pt., 23 paź.” */
export function formatShortDate(value: string | Date | null | undefined): string {
  if (!value) return '';
  const d = toDate(value);
  return `${WEEKDAYS[d.getDay()]}, ${d.getDate()} ${MONTHS[d.getMonth()]}.`;
}

/** „14:30” — format 24-godzinny. */
export function formatTime(value: string | Date | null | undefined): string {
  if (!value) return '';
  const d = toDate(value);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

/** „czw., 12 lis. · 11:00” */
export function formatDateTime(value: string | Date | null | undefined): string {
  if (!value) return '';
  return `${formatShortDate(value)} · ${formatTime(value)}`;
}

/** Na listach rozmów: dziś → „14:02”, wczoraj → „wczoraj”, w tym tygodniu → „pn.”, starsze → „23 paź.”. */
export function formatRelativeDay(value: string | Date | null | undefined, now: Date = new Date()): string {
  if (!value) return '';
  const d = toDate(value);
  const startOf = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const days = Math.round((startOf(now) - startOf(d)) / 86_400_000);
  if (days <= 0) return formatTime(d);
  if (days === 1) return 'wczoraj';
  if (days < 7) return WEEKDAYS[d.getDay()];
  return `${d.getDate()} ${MONTHS[d.getMonth()]}.`;
}

/** Czas filmu: 42 → „0:42”, 130 → „2:10”. */
export function formatDuration(seconds: number | null | undefined): string {
  if (seconds === null || seconds === undefined) return '';
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

/** Zmiana procentowa ze strzałką i znakiem: 12 → „▲ +12%”, −3 → „▼ −3%”. */
export function formatChange(percent: number): string {
  if (percent > 0) return `▲ +${percent}%`;
  if (percent < 0) return `▼ −${Math.abs(percent)}%`;
  return '— 0%';
}

/**
 * Forma rzeczownika po liczbie: 1 oferta, 2–4 oferty (oprócz 12–14), pozostałe ofert. Liczby od 1000 wzwyż
 * wyświetla się skrótem („12,4 tys.”), po którym zawsze idzie dopełniacz, więc dostają formę „many”.
 */
export function pluralPl(count: number | null | undefined, one: string, few: string, many: string): string {
  const n = Math.abs(Math.trunc(count ?? 0));
  if (n === 1) return one;
  if (n < 1000 && n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14)) return few;
  return many;
}

/** Inicjały do awatara: „Elektro-Market” → „EM”, „Marek K.” → „MK”. */
export function initials(name: string | null | undefined): string {
  if (!name) return '?';
  // Spójniki („i”, „w”, „z”) pomijamy: „Dom i Kawa” → „DK”.
  const parts = name.replace(/[^\p{L}\s-]/gu, ' ').split(/[\s-]+/).filter((p) => p.length > 1 || p === p.toUpperCase());
  return (parts.length >= 2 ? parts[0][0] + parts[1][0] : name.slice(0, 2)).toUpperCase();
}

/** Złotówki z pola formularza („389,00”, „1 150”) → grosze. */
export function parseZloty(input: string): number | null {
  const normalized = input.replace(/[\s zł]/g, '').replace(',', '.');
  if (!normalized) return null;
  const value = Number(normalized);
  return Number.isFinite(value) ? Math.round(value * 100) : null;
}

export function pln(amount: number): Money {
  return { amount, currency: 'PLN' };
}
