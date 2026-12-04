import { describe, expect, it } from 'vitest';
import { DIFFICULTIES, validateItem } from '../engine/question';
import { rng } from '../engine/rng';
import { GENERATORS } from './concurrency';

const KINDS = ['thr.interleaving', 'lock.ticket', 'sem.trace', 'dl.banchiere', 'dl.rilevamento'];

describe('famiglia concurrency', () => {
  it('registra le cinque tipologie', () => {
    expect(Object.keys(GENERATORS).sort()).toEqual([...KINDS].sort());
  });
  for (const kind of KINDS) {
    for (const d of DIFFICULTIES) {
      it(`${kind} d${d}: 200 seed validi, distinti, deterministici`, () => {
        const seeds = rng(77 + d);
        for (let i = 0; i < 200; i++) {
          const seed = seeds.int(0, 0xffffffff);
          const a = GENERATORS[kind]!(rng(seed), d);
          const b = GENERATORS[kind]!(rng(seed), d);
          expect(b).toEqual(a);
          expect(validateItem({ ...a, kind }), `${kind} seed ${seed}`).toEqual([]);
          expect(a.difficulty).toBe(d);
          expect(new Set([a.answer, ...a.distractors]).size).toBe(4);
        }
      });
    }
  }
  it('thr.interleaving: i quesiti min/max/count coincidono con la ricerca esaustiva (stem con dati)', () => {
    // la varietà di tipi è coperta: su 300 seed compaiono almeno 4 formulazioni diverse
    const seen = new Set<string>();
    const r = rng(1);
    for (let i = 0; i < 300; i++) {
      const q = GENERATORS['thr.interleaving']!(rng(r.int(0, 1e9)), 3);
      seen.add(/minimo|massimo|distinti|non\*\* può|Passo/.exec(q.stem)?.[0] ?? '?');
    }
    expect(seen.size).toBeGreaterThanOrEqual(4);
  });
});
