import { describe, expect, it } from 'vitest';
import { DIFFICULTIES, validateItem } from '../engine/question';
import { rng } from '../engine/rng';
import { emat, linearTableBytes, multiLevelUsage, ptGeometry, simulateArray } from '../engine/tlb';
import { GENERATORS, arrayCase, ematCase, formatBytes, multiCase } from './tlb';

const SEEDS = 200;
const KINDS = ['tlb.emat', 'tlb.multilivello', 'tlb.array'];

describe('formatBytes', () => {
  it('usa unità binarie esatte', () => {
    expect(formatBytes(4096)).toBe('4 KiB');
    expect(formatBytes(4 * 1024 * 1024)).toBe('4 MiB');
    expect(formatBytes(1500)).toBe('1500 B');
    expect(formatBytes(2 ** 39)).toBe('512 GiB');
  });
});

describe('registro locale', () => {
  it('ha le 3 tipologie', () => {
    expect(Object.keys(GENERATORS).sort()).toEqual([...KINDS].sort());
  });
});

for (const kind of KINDS) {
  describe(`generatore ${kind}`, () => {
    for (const d of DIFFICULTIES) {
      it(`difficoltà ${d}: ${SEEDS} seed validi e deterministici`, () => {
        const seeds = rng(500 + d);
        for (let i = 0; i < SEEDS; i++) {
          const seed = seeds.int(0, 0xffffffff);
          const q = GENERATORS[kind]!(rng(seed), d);
          const errs = validateItem({ ...q, kind });
          expect(errs, `${kind} seed ${seed}: ${errs.join(', ')}`).toEqual([]);
          expect(q.difficulty).toBe(d);
          expect(new Set([q.answer, ...q.distractors]).size).toBe(4);
          expect(q.stem).not.toMatch(/\bNaN\b|undefined|Infinity/);
          expect(q.explanation).not.toMatch(/\bNaN\b|undefined|Infinity/);
          expect(GENERATORS[kind]!(rng(seed), d)).toEqual(q);
        }
      });
    }
  });
}

describe('risposta = valore del motore', () => {
  it('tlb.emat (EMAT)', () => {
    let checked = 0;
    for (let seed = 0; seed < 300; seed++) {
      const c = ematCase(rng(seed), 2);
      const q = GENERATORS['tlb.emat']!(rng(seed), 2);
      const v = emat(c.hPct / 100, c.tTlb, c.tMem, c.levels);
      expect(parseFloat(q.answer)).toBeCloseTo(v, 2);
      expect(q.answer).toMatch(/ ns$/);
      checked++;
    }
    expect(checked).toBe(300);
  });

  it('tlb.multilivello (livelli, memoria, lineare)', () => {
    const seen = new Set<string>();
    for (let seed = 0; seed < 600; seed++) {
      const d = DIFFICULTIES[seed % 3]!;
      const c = multiCase(rng(seed), d);
      const g = ptGeometry(c);
      const q = GENERATORS['tlb.multilivello']!(rng(seed), d);
      seen.add(c.ask);
      if (c.ask === 'levels') expect(q.answer).toBe(String(g.levels));
      if (c.ask === 'top-bits') expect(q.answer).toBe(`${g.bitsPerLevel[0]} bit`);
      if (c.ask === 'linear') expect(q.answer).toBe(formatBytes(linearTableBytes(g)));
      if (c.ask === 'memory')
        expect(q.answer).toBe(formatBytes(multiLevelUsage(g, c.usedPages).totalBytes));
    }
    expect([...seen].sort()).toEqual(['levels', 'linear', 'memory', 'top-bits']);
  });

  it('tlb.array (miss, hit, hit rate)', () => {
    const seen = new Set<string>();
    for (let seed = 0; seed < 600; seed++) {
      const d = DIFFICULTIES[seed % 3]!;
      const c = arrayCase(rng(seed), d);
      const s = simulateArray(c);
      const q = GENERATORS['tlb.array']!(rng(seed), d);
      seen.add(c.ask);
      if (c.ask === 'misses') expect(q.answer).toBe(String(s.misses));
      if (c.ask === 'hits') expect(q.answer).toBe(String(s.hits));
      if (c.ask === 'rate') expect(q.answer).toBe(`${(s.hitRate * 100).toFixed(2)} %`);
    }
    expect([...seen].sort()).toEqual(['hits', 'misses', 'rate']);
  });
});

describe('convenzioni dichiarate nello stem', () => {
  it('EMAT dichiara miss = L accessi alla page table + dato', () => {
    const q = GENERATORS['tlb.emat']!(rng(1), 2);
    expect(q.stem).toMatch(/page fault/);
    expect(q.stem).toMatch(/livelli/);
  });
  it('array dichiara TLB iniziale vuota', () => {
    const q = GENERATORS['tlb.array']!(rng(1), 3);
    expect(q.stem).toMatch(/inizialmente vuota/);
  });
});
