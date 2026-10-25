import { computed, type ResourceRef } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';

/**
 * {@link rxResource}, w którym `value()` w stanie błędu zwraca `undefined` zamiast rzucać `ResourceValueError`.
 *
 * Treść `<r-state>` (ng-content) liczy rodzic zawsze, także gdy `r-state` jej nie pokazuje. Szablon z
 * `res.value()?.items` rzucałby więc przy każdym 4xx/5xx, a ekran zostawałby na „Ładowanie…”. Błąd nadal widać
 * w `status()`/`error()`, więc `<r-state>` pokazuje stan błędu.
 */
export const apiResource: typeof rxResource = ((options: Parameters<typeof rxResource>[0]) => {
  const res = rxResource(options) as ResourceRef<unknown>;
  const original = res.value;
  const safe = computed(() => (res.status() === 'error' ? undefined : original()));
  const value = Object.assign(safe, { set: original.set, update: original.update, asReadonly: () => safe });
  Object.defineProperty(res, 'value', { value, configurable: true });
  return res;
}) as typeof rxResource;
