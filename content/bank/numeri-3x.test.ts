// Verifica dei (pochi) valori numerici banali presenti nelle banche di teoria 3.x–4.x.
import { describe, expect, it } from 'vitest';
import { semRun } from '../../src/engine/concurrency';
import { BANK as B34 } from './3-4';

describe('numeri banca 3.4 (calcolati dal motore)', () => {
  it('3.4:008: semaforo a 3, quattro wait e una post (POSIX)', () => {
    const item = B34.find((x) => x.id === 'b:3.4:008')!;
    expect(item.stem).toContain('parte da 3. Quattro thread fanno ciascuno una wait');
    const ops = [1, 2, 3, 4].map((t) => ({ thread: t, op: 'wait' as const }));
    const r = semRun(3, [...ops, { thread: 5, op: 'post' }]);
    expect(r.blocked).toEqual([]);
    expect(r.value).toBe(0);
    expect(item.answer).toMatch(/^Nessuno dorme.*valore 0$/);
  });
});
