import {
  formatChange, formatCompact, formatDuration, formatMoney, formatNumber, formatPriceFrom, formatRating,
  formatRelativeDay, formatShortDate, formatTime, initials, NBSP, parseZloty, pln, pluralPl,
} from './format';

/** Formaty z rynek-docs/design-system/README.md („Treść i język”). */
describe('format', () => {
  it('ceny w groszach → „389,00 zł” z twardą spacją tysięcy', () => {
    expect(formatMoney(pln(38900))).toBe(`389,00${NBSP}zł`);
    expect(formatMoney(pln(115000))).toBe(`1${NBSP}150,00${NBSP}zł`);
    expect(formatMoney(pln(4187000), { decimals: false })).toBe(`41${NBSP}870${NBSP}zł`);
    expect(formatMoney(pln(999))).toBe(`9,99${NBSP}zł`);
  });

  it('cena usługi „od 35 zł/m²”', () => {
    expect(formatPriceFrom(pln(3500), 'm²')).toBe(`od 35${NBSP}zł/m²`);
    expect(formatPriceFrom(pln(4550), 'godz.')).toBe(`od 45,50${NBSP}zł/godz.`);
  });

  it('skróty liczb „12,4 tys.”', () => {
    expect(formatCompact(12_400)).toBe(`12,4${NBSP}tys.`);
    expect(formatCompact(1_200)).toBe(`1,2${NBSP}tys.`);
    expect(formatCompact(8_000)).toBe(`8${NBSP}tys.`);
    expect(formatCompact(980)).toBe('980');
    expect(formatNumber(18_420)).toBe(`18${NBSP}420`);
  });

  it('ocena zawsze z licznością „4,9 (128)”', () => {
    expect(formatRating(4.9, 128)).toBe('4,9 (128)');
    expect(formatRating(4.9, 1200)).toBe(`4,9 (1,2${NBSP}tys.)`);
    expect(formatRating(5, 214)).toBe('5,0 (214)');
  });

  it('daty „pt., 23 paź.” i godziny 24 h', () => {
    const d = new Date(2026, 9, 23, 14, 30);
    expect(formatShortDate(d)).toBe('pt., 23 paź.');
    expect(formatTime(d)).toBe('14:30');
    const now = new Date(2026, 9, 23, 18, 0);
    expect(formatRelativeDay(d, now)).toBe('14:30');
    expect(formatRelativeDay(new Date(2026, 9, 22, 9, 0), now)).toBe('wczoraj');
  });

  it('zmiana ze strzałką i znakiem, czas filmu, inicjały, parsowanie kwot', () => {
    expect(formatChange(12)).toBe('▲ +12%');
    expect(formatChange(-3)).toBe('▼ −3%');
    expect(formatDuration(42)).toBe('0:42');
    expect(formatDuration(130)).toBe('2:10');
    expect(initials('Elektro-Market')).toBe('EM');
    expect(initials('Marek K.')).toBe('MK');
    expect(initials('Dom i Kawa')).toBe('DK');
    expect(parseZloty('1 150,00 zł')).toBe(115000);
    expect(parseZloty('389,5')).toBe(38950);
    expect(parseZloty('')).toBeNull();
  });

  it('odmiana po liczbie „1 oferta, 3 oferty, 5 ofert, 12 ofert, 22 oferty”', () => {
    const offers = (n: number) => pluralPl(n, 'oferta', 'oferty', 'ofert');
    expect([0, 1, 3, 5, 12, 22, 104, 1002].map(offers)).toEqual(['ofert', 'oferta', 'oferty', 'ofert', 'ofert', 'oferty', 'oferty', 'ofert']);
  });
});
