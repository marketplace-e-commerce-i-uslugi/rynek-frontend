import { Subject } from 'rxjs';
import { describe, expect, it } from 'vitest';
import { SerialSaver } from './serial-saver';

/** Zapis kompletu stanu po jednym żądaniu naraz: serwer dostaje wartości w kolejności, a ostatnia wygrywa. */
describe('SerialSaver', () => {
  function setup() {
    const sent: number[] = [];
    const inFlight: Subject<void>[] = [];
    const errors: unknown[] = [];
    const saver = new SerialSaver<number>(
      (v) => {
        sent.push(v);
        const s = new Subject<void>();
        inFlight.push(s);
        return s;
      },
      (e) => errors.push(e),
    );
    return { saver, sent, inFlight, errors };
  }

  it('wysyła od razu, gdy nic nie trwa', () => {
    const { saver, sent } = setup();
    saver.push(1);
    expect(sent).toEqual([1]);
  });

  it('w trakcie zapisu zbiera kolejne wartości i po jego końcu wysyła tylko najnowszą', () => {
    const { saver, sent, inFlight } = setup();
    saver.push(1);
    saver.push(2);
    saver.push(3);
    expect(sent).toEqual([1]);
    inFlight[0].complete();
    expect(sent).toEqual([1, 3]);
    inFlight[1].complete();
    expect(sent).toEqual([1, 3]);
  });

  it('po zakończeniu bez oczekujących znów wysyła od razu', () => {
    const { saver, sent, inFlight } = setup();
    saver.push(1);
    inFlight[0].complete();
    saver.push(2);
    expect(sent).toEqual([1, 2]);
  });

  it('po błędzie zgłasza go, porzuca oczekującą wartość i przyjmuje następne zapisy', () => {
    const { saver, sent, inFlight, errors } = setup();
    saver.push(1);
    saver.push(2);
    inFlight[0].error(new Error('503'));
    expect(errors).toHaveLength(1);
    expect(sent).toEqual([1]);
    saver.push(3);
    expect(sent).toEqual([1, 3]);
  });
});
