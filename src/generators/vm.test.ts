import { describe, expect, it } from 'vitest';
import { DIFFICULTIES, buildQuestion, validateItem } from '../engine/question';
import { rng } from '../engine/rng';
import { GENERATORS } from './vm';

const SEEDS = 200;
const KINDS = ['vm.rimpiazzo', 'vm.eat'] as const;

describe('registro vm', () => {
  it('espone le due tipologie', () => {
    expect(Object.keys(GENERATORS).sort()).toEqual([...KINDS].sort());
  });
});

for (const kind of KINDS) {
  describe(`generatore ${kind} (UAC-3)`, () => {
    for (const d of DIFFICULTIES) {
      it(`difficoltà ${d}: ${SEEDS} seed validi e deterministici`, () => {
        const seeds = rng(500 + d);
        for (let i = 0; i < SEEDS; i++) {
          const seed = seeds.int(0, 0xffffffff);
          const a = GENERATORS[kind]!(rng(seed), d);
          const b = GENERATORS[kind]!(rng(seed), d);
          expect(b).toEqual(a);
          const errs = validateItem({ ...a, kind });
          expect(errs, `${kind} seed ${seed}: ${errs.join(', ')}`).toEqual([]);
          expect(a.difficulty).toBe(d);
          expect(new Set([a.answer, ...a.distractors]).size).toBe(4);
          expect(a.stem.length).toBeGreaterThan(20);
          expect(a.explanation.length).toBeGreaterThan(20);
          const q = buildQuestion({ ...a, kind }, seed, `gen:${kind}:${seed}:${d}`);
          expect(q.options[q.correct]).toBe(a.answer);
          // ogni distrattore ha una nota
          expect(a.notes?.every((n) => typeof n === 'string' && n.length > 0)).toBe(true);
        }
      });
    }
  });
}

describe('contenuto', () => {
  it('rimpiazzo: lo stem dichiara le convenzioni e la spiegazione ha la tabella', () => {
    for (let s = 0; s < 40; s++) {
      const q = GENERATORS['vm.rimpiazzo']!(rng(s), 3);
      expect(q.stem).toContain('frame inizialmente vuoti');
      expect(q.explanation).toContain('| Passo |');
    }
  });

  it('eat: punto decimale e unità ns', () => {
    for (let s = 0; s < 60; s++) {
      const q = GENERATORS['vm.eat']!(rng(s), 1);
      expect(q.answer).toMatch(/^\d+\.\d{2} ns$/);
      expect(q.answer).not.toContain(',');
    }
  });

  it('eat: risposta di riferimento per seed fisso coerente con la formula', () => {
    const q = GENERATORS['vm.eat']!(rng(3), 1);
    const m =
      /(\d+) ns; servire un page fault richiede in media (\d+) ms.*un page fault ogni (\d+) accessi/s.exec(
        q.stem,
      );
    expect(m).not.toBeNull();
    const [tM, tF, n] = [Number(m![1]), Number(m![2]), Number(m![3])];
    const expected = (1 / n) * tF * 1e6 + (1 - 1 / n) * tM;
    expect(q.answer).toBe(`${expected.toFixed(2)} ns`);
  });
});
