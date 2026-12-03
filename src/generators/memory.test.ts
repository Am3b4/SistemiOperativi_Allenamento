import { describe, expect, it } from 'vitest';
import { DIFFICULTIES, validateItem, type Difficulty } from '../engine/question';
import { rng } from '../engine/rng';
import { allocate, allocateSequence, largestHole, translateSegment } from '../engine/memory';
import {
  GENERATORS,
  solveAlloc,
  solveDim,
  solvePag,
  solveReloc,
  solveSeg,
  specAlloc,
  specDim,
  specPag,
  specReloc,
  specSeg,
} from './memory';

const SEEDS = 200;
const KINDS = ['mem.rilocazione', 'mem.alloc', 'seg.traduzione', 'pag.indirizzo', 'pag.dimensioni'];

describe('registro locale', () => {
  it('ha le 5 chiavi', () => {
    expect(Object.keys(GENERATORS).sort()).toEqual([...KINDS].sort());
  });
});

for (const kind of KINDS) {
  describe(`generatore ${kind}`, () => {
    for (const d of DIFFICULTIES) {
      it(`difficoltà ${d}: ${SEEDS} seed validi, distinti, deterministici`, () => {
        const seeds = rng(7000 + d);
        for (let i = 0; i < SEEDS; i++) {
          const seed = seeds.int(0, 0xffffffff);
          const data = GENERATORS[kind]!(rng(seed), d);
          const errs = validateItem({ ...data, kind } as never);
          expect(errs, `${kind} seed ${seed}: ${errs.join(', ')}`).toEqual([]);
          expect(data.difficulty).toBe(d);
          expect(new Set([data.answer, ...data.distractors]).size).toBe(4);
          expect(data.notes).toHaveLength(3);
          expect(data).toEqual(GENERATORS[kind]!(rng(seed), d));
          expect(data.stem + data.explanation).not.toMatch(/NaN|undefined|Infinity|-0\b/);
        }
      });
    }
  });
}

const each = (f: (seed: number, d: Difficulty) => void) => {
  for (const d of DIFFICULTIES) for (let s = 1; s <= SEEDS; s++) f(s * 7919, d);
};

describe('risposte = motore', () => {
  it('rilocazione', () => {
    each((seed, d) => {
      const spec = specReloc(rng(seed), d);
      const data = GENERATORS['mem.rilocazione']!(rng(seed), d);
      const sol = solveReloc(spec);
      const f = (n: number) => (spec.hex ? `0x${n.toString(16).toUpperCase()}` : String(n));
      expect(data.answer).toBe(sol.ok ? f(sol.value) : 'Eccezione: indirizzo fuori dai limiti');
      if (sol.ok && spec.dir === 'l2p') expect(sol.value).toBe(spec.base + spec.input);
      if (sol.ok && spec.dir === 'p2l') expect(sol.value).toBe(spec.input - spec.base);
    });
  });

  it('allocazione: coerente con il motore, la prima richiesta è soddisfacibile', () => {
    each((seed, d) => {
      const spec = specAlloc(rng(seed), d);
      const data = GENERATORS['mem.alloc']!(rng(seed), d);
      expect(data.answer).toBe(solveAlloc(spec));
      expect(Math.max(...spec.holes.map((h) => h.size))).toBeGreaterThanOrEqual(spec.requests[0]!);
      if (spec.mode === 'largest') {
        const seq = allocateSequence(spec.holes, spec.requests, spec.policy);
        expect(data.answer).toBe(`${largestHole(seq.holes)} KiB`);
      }
      if (spec.mode === 'which') {
        const res = allocate(spec.holes, spec.requests[0]!, spec.policy);
        expect(data.answer.startsWith(`B${res.index + 1} `)).toBe(true);
      }
    });
  });

  it('segmentazione', () => {
    each((seed, d) => {
      const spec = specSeg(rng(seed), d);
      const data = GENERATORS['seg.traduzione']!(rng(seed), d);
      const sol = solveSeg(spec);
      const t = translateSegment(spec.cfg, spec.vaddr);
      expect(sol.ok).toBe(t.ok);
      const f = (n: number) => (spec.hex ? `0x${n.toString(16).toUpperCase()}` : String(n));
      expect(data.answer).toBe(sol.ok ? f(sol.physical) : 'Segmentation fault');
      // regioni fisiche non negative
      for (const s of Object.values(spec.cfg.segments)) {
        expect(s!.base - (s!.growsDown ? s!.size : 0)).toBeGreaterThanOrEqual(0);
      }
    });
  });

  it('paginazione: indirizzo', () => {
    each((seed, d) => {
      const spec = specPag(rng(seed), d);
      const data = GENERATORS['pag.indirizzo']!(rng(seed), d);
      expect(data.answer).toBe(solvePag(spec));
      if (d === 3) expect([600, 750, 1000, 1200, 1500]).toContain(spec.pageSize);
      if (d === 2) expect(data.answer).toMatch(/^0x[0-9A-F]+$/);
    });
  });

  it('paginazione: dimensioni', () => {
    each((seed, d) => {
      const spec = specDim(rng(seed), d);
      const data = GENERATORS['pag.dimensioni']!(rng(seed), d);
      expect(data.answer).toBe(solveDim(spec));
    });
  });
});

describe('casi di riferimento', () => {
  it('dimensioni: 32 bit, 4 KiB, PTE 4 B → 4 MiB', () => {
    const s = {
      mode: 'table',
      addrBits: 32,
      pageSize: 4096,
      pteSize: 4,
      physBytes: 2 ** 30,
      askVpn: true,
      nProc: 1,
    } as const;
    expect(solveDim(s)).toBe('4 MiB');
    expect(solveDim({ ...s, mode: 'bits' })).toBe('20 bit');
    expect(solveDim({ ...s, mode: 'bits', askVpn: false })).toBe('12 bit');
    expect(solveDim({ ...s, mode: 'tableN', nProc: 8 })).toBe('32 MiB');
  });
});
