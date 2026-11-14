import { computed, effect, signal, untracked } from '@angular/core';
import type { Observable } from 'rxjs';
import type { CursorPage } from './models';

/**
 * Doładowywanie kolejnych stron po kursorze: pierwsza strona pochodzi z zasobu (`first`), następne dokleja `loadMore()`.
 * Nowa pierwsza strona (zmiana chipa, filtra, przeładowanie) czyści doładowane oferty. Wywołuj w kontekście wstrzykiwania
 * (pole komponentu), bo używa `effect`.
 */
export function cursorPager<T>(first: () => CursorPage<T> | undefined, next: (cursor: string) => Observable<CursorPage<T>>, key: (item: T) => string) {
  const extra = signal<{ items: T[]; nextCursor: string | null } | undefined>(undefined);
  const loading = signal(false);
  const failed = signal(false);

  effect(() => {
    first();
    untracked(() => {
      extra.set(undefined);
      loading.set(false);
      failed.set(false);
    });
  });

  const items = computed(() => {
    const head = first()?.items ?? [];
    const seen = new Set(head.map(key));
    return [...head, ...(extra()?.items ?? []).filter((i) => !seen.has(key(i)))];
  });
  const nextCursor = computed(() => (extra() ? extra()!.nextCursor : (first()?.nextCursor ?? null)));

  function loadMore(): void {
    const cursor = nextCursor();
    const base = first();
    if (!cursor || loading()) return;
    loading.set(true);
    failed.set(false);
    next(cursor).subscribe({
      next: (page) => {
        if (first() !== base) return;
        extra.set({ items: [...(extra()?.items ?? []), ...page.items], nextCursor: page.nextCursor });
        loading.set(false);
      },
      error: () => {
        if (first() !== base) return;
        loading.set(false);
        failed.set(true);
      },
    });
  }

  return { items, hasMore: computed(() => !!nextCursor()), loading: loading.asReadonly(), failed: failed.asReadonly(), loadMore };
}
