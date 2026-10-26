export interface ImageSize {
  width: number;
  height: number;
}

/**
 * Baner kanału: ok. 6:1 na komputerze i 4:1 na telefonie, więc mniejsze albo zbyt wysokie zdjęcie wychodzi rozmyte
 * lub mocno ucięte. Minimum jak w ustawieniach kanału (design system).
 */
export const BANNER_MIN: ImageSize = { width: 1920, height: 320 };
export const BANNER_MIN_RATIO = 3;

/** Wymiary obrazka z pliku albo `null`, gdy przeglądarka go nie odczyta (wtedy decyduje serwer). */
export async function readImageSize(file: Blob): Promise<ImageSize | null> {
  try {
    const bitmap = await createImageBitmap(file);
    const size = { width: bitmap.width, height: bitmap.height };
    bitmap.close();
    return size;
  } catch {
    return null;
  }
}

/** Powód odrzucenia banera albo `null`, gdy wymiary pasują. */
export function bannerProblem(size: ImageSize): string | null {
  if (size.width < BANNER_MIN.width || size.height < BANNER_MIN.height) {
    return `Baner ma ${size.width}×${size.height} px. Potrzebujemy co najmniej ${BANNER_MIN.width}×${BANNER_MIN.height} px.`;
  }
  if (size.width / size.height < BANNER_MIN_RATIO) {
    return `Baner musi być co najmniej trzy razy szerszy niż wysoki (ten ma ${size.width}×${size.height} px).`;
  }
  return null;
}
