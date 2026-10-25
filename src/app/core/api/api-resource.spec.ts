import { ApplicationRef, Injector, runInInjectionContext, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { apiResource } from './api-resource';

describe('apiResource', () => {
  async function settle(): Promise<void> {
    await TestBed.inject(ApplicationRef).whenStable();
  }

  it('w stanie błędu value() zwraca undefined, a error() zawiera błąd', async () => {
    const res = runInInjectionContext(TestBed.inject(Injector), () => apiResource({ stream: () => throwError(() => new Error('503')) }));
    await settle();

    expect(res.status()).toBe('error');
    expect(res.value()).toBeUndefined();
    expect(res.hasValue()).toBe(false);
    expect((res.error() as Error).message).toBe('503');
  });

  it('z danymi działa jak rxResource, także set() i ponowne pobranie', async () => {
    const id = signal(1);
    const res = runInInjectionContext(TestBed.inject(Injector), () => apiResource({ params: () => id(), stream: ({ params }) => of({ id: params }) }));
    await settle();
    expect(res.value()).toEqual({ id: 1 });

    res.value.set({ id: 7 });
    expect(res.value()).toEqual({ id: 7 });

    id.set(2);
    await settle();
    expect(res.value()).toEqual({ id: 2 });
  });
});
