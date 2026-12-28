// UAC-3 (proprietà comuni a tutti i generatori registrati) e UAC-9 (copertura delle tipologie G).
import { describe, expect, it } from 'vitest';
import { KINDS } from '../../content/kinds';
import { DIFFICULTIES, validateItem } from '../engine/question';
import { rng } from '../engine/rng';
import { GENERATORS, fromGenId, generate, genId, parseGenId } from './index';

const SEEDS = 200;

describe('registro generatori', () => {
  it('ogni generatore è associato a una tipologia G del catalogo', () => {
    for (const kind of Object.keys(GENERATORS)) {
      const k = KINDS.find((x) => x.id === kind);
      expect(k, kind).toBeDefined();
      expect(k!.mode, kind).toBe('generatore');
    }
  });

  it('ogni tipologia G ha un generatore (UAC-9)', () => {
    const missing = KINDS.filter((k) => k.mode === 'generatore' && !GENERATORS[k.id]).map(
      (k) => k.id,
    );
    expect(missing).toEqual([]);
  });

  it('id riproducibile', () => {
    expect(genId('sched.rr', 42, 3)).toBe('gen:sched.rr:42:3');
    expect(parseGenId('gen:sched.rr:42:3')).toEqual({ kind: 'sched.rr', seed: 42, difficulty: 3 });
    expect(parseGenId('gen:sched.rr:42')).toEqual({ kind: 'sched.rr', seed: 42, difficulty: 2 });
    expect(parseGenId('gen:sched.rr:abc')).toBeNull();
    expect(parseGenId('b:2.2:001')).toBeNull();
  });
});

for (const kind of Object.keys(GENERATORS)) {
  describe(`generatore ${kind} (UAC-3)`, () => {
    for (const d of DIFFICULTIES) {
      it(`difficoltà ${d}: ${SEEDS} seed validi e deterministici`, () => {
        const seeds = rng(1000 + d);
        for (let i = 0; i < SEEDS; i++) {
          const seed = seeds.int(0, 0xffffffff);
          const q = generate(kind, seed, d);
          const data = GENERATORS[kind]!(rng(seed), d);
          const errs = validateItem({ ...data, kind });
          expect(errs, `${kind} seed ${seed}: ${errs.join(', ')}`).toEqual([]);
          expect(data.difficulty).toBe(d);
          expect(q.options[q.correct]).toBe(data.answer);
          expect(new Set(q.options).size).toBe(5);
          expect(fromGenId(q.id)).toEqual(q);
        }
      });
    }
  });
}

describe('casi rari trovati su molti semi', () => {
  // Semi che, prima della correzione, non trovavano 4 distrattori o producevano un NaN.
  const RARE = [
    711010997, 1325487711, 2684271244, 3117854677, 3728422485, 2940528891, 3781357648, 2953868651,
    3350152545, 2387652906,
  ];
  for (const kind of ['pag.indirizzo', 'dl.rilevamento', 'sched2.mlfq', 'sem.trace'])
    it(kind, () => {
      for (const seed of RARE)
        for (const d of DIFFICULTIES)
          expect(validateItem({ ...GENERATORS[kind]!(rng(seed), d), kind })).toEqual([]);
    });
});
