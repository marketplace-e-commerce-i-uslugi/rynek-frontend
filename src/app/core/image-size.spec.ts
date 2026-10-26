import { bannerProblem } from './image-size';

describe('bannerProblem', () => {
  it('przyjmuje szeroki baner o wystarczającej rozdzielczości', () => {
    expect(bannerProblem({ width: 1920, height: 320 })).toBeNull();
    expect(bannerProblem({ width: 2400, height: 800 })).toBeNull();
  });

  it('odrzuca za mały albo zbyt wysoki obraz z wymiarami w komunikacie', () => {
    expect(bannerProblem({ width: 1200, height: 300 })).toBe('Baner ma 1200×300 px. Potrzebujemy co najmniej 1920×320 px.');
    expect(bannerProblem({ width: 1920, height: 319 })).toContain('co najmniej 1920×320 px');
    expect(bannerProblem({ width: 2400, height: 1200 })).toBe('Baner musi być co najmniej trzy razy szerszy niż wysoki (ten ma 2400×1200 px).');
  });
});
