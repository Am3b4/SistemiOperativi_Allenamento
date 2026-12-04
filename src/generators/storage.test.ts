import { describe, expect, it } from 'vitest';
import { DIFFICULTIES, validateItem } from '../engine/question';
import { rng } from '../engine/rng';
import { GENERATORS } from './storage';

const SEEDS = 200;

describe('famiglia storage', () => {
  it('registra le quattro tipologie', () => {
    expect(Object.keys(GENERATORS).sort()).toEqual(
      ['disk.scheduling', 'disk.tempo', 'io.costi', 'ssd.calcoli'].sort(),
    );
  });

  for (const kind of Object.keys(GENERATORS)) {
    for (const d of DIFFICULTIES) {
      it(`${kind} d${d}: ${SEEDS} seed validi, distinti, deterministici`, () => {
        for (let seed = 1; seed <= SEEDS; seed++) {
          const a = GENERATORS[kind]!(rng(seed), d);
          const b = GENERATORS[kind]!(rng(seed), d);
          expect(a).toEqual(b);
          expect(a.difficulty).toBe(d);
          const errs = validateItem({ ...a, kind });
          expect(errs, `${kind} seed ${seed}: ${errs.join(', ')}`).toEqual([]);
          expect(a.notes?.length).toBe(3);
          expect(a.stem).not.toMatch(/\d,\d/);
        }
      });
    }
  }

  it('i quesiti variano con il seed', () => {
    for (const kind of Object.keys(GENERATORS)) {
      const stems = new Set<string>();
      for (let seed = 1; seed <= 50; seed++) stems.add(GENERATORS[kind]!(rng(seed), 2).stem);
      expect(stems.size, kind).toBeGreaterThan(20);
    }
  });
});
