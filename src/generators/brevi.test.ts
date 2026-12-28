// UAC-3 (calcoli brevi d'esame): la risposta viene ricalcolata dal testo, con formule indipendenti.
import { describe, expect, it } from 'vitest';
import { DIFFICULTIES, type QuestionData } from '../engine/question';
import { rng } from '../engine/rng';
import { GENERATORS, cpuTimeMs, pow2Bytes, semCount } from './brevi';

const SEEDS = 300;
const UNIT: Record<string, bigint> = {
  byte: 1n,
  KiB: 1n << 10n,
  MiB: 1n << 20n,
  GiB: 1n << 30n,
  TiB: 1n << 40n,
  PiB: 1n << 50n,
  EiB: 1n << 60n,
  ZiB: 1n << 70n,
};
const SIZE = /(\d+) (byte|[KMGTPEZ]iB)/g;
/** Tutte le quantità di memoria del testo, in byte. */
const sizes = (s: string): bigint[] =>
  [...s.matchAll(SIZE)].map((m) => BigInt(m[1]!) * UNIT[m[2]!]!);
const nums = (s: string): number[] => [...s.matchAll(/\d+(?:\.\d+)?/g)].map((m) => Number(m[0]));

function each(kind: string, d: 1 | 2 | 3, check: (q: QuestionData) => void) {
  for (let seed = 1; seed <= SEEDS; seed++) check(GENERATORS[kind]!(rng(seed * 7919), d));
}

describe('funzioni di base', () => {
  it('pow2Bytes', () => {
    expect(pow2Bytes(0)).toBe('1 byte');
    expect(pow2Bytes(12)).toBe('4 KiB');
    expect(pow2Bytes(36)).toBe('64 GiB');
    expect(pow2Bytes(60)).toBe('1 EiB');
    for (let b = 0; b <= 75; b++) expect(sizes(pow2Bytes(b))).toEqual([1n << BigInt(b)]);
    expect(() => pow2Bytes(-1)).toThrow();
    expect(() => pow2Bytes(1.5)).toThrow();
  });

  it('cpuTimeMs: 1000 milioni di istruzioni, CPI 2, 2 GHz → 1 s', () => {
    expect(cpuTimeMs(1000, 2, 2)).toBe(1000);
  });

  it('semCount coincide con una simulazione passo per passo (POSIX)', () => {
    for (let v = 0; v <= 5; v++)
      for (let w = 0; w <= 8; w++)
        for (let p = 0; p <= 8; p++) {
          let value = v;
          let blocked = 0;
          for (let i = 0; i < w; i++) {
            if (value > 0) value--;
            else blocked++;
          }
          for (let i = 0; i < p; i++) {
            if (blocked > 0) blocked--;
            else value++;
          }
          expect(semCount(v, w, p), `${v},${w},${p}`).toMatchObject({ blocked, value });
          // Stessi bloccati nel modello di Dijkstra, valore v − w + p.
          expect(value - blocked).toBe(v - w + p);
        }
  });
});

describe('arch.cpu', () => {
  it('d1: istruzioni × CPI / frequenza', () => {
    each('arch.cpu', 1, (q) => {
      const [instr, cpi, ghz] = nums(q.stem);
      const ms = ((instr! * 1e6 * cpi!) / (ghz! * 1e9)) * 1000;
      expect(nums(q.answer)[0]).toBeCloseTo(ms, 6);
    });
  });
  it('d2: CPI medio pesato', () => {
    each('arch.cpu', 2, (q) => {
      const [pA, cA, pM, cM, pB, cB] = nums(q.stem);
      expect(pA! + pM! + pB!).toBe(100);
      expect(nums(q.answer)[0]).toBeCloseTo((pA! * cA! + pM! * cM! + pB! * cB!) / 100, 2);
    });
  });
  it('d3: vince il CPI/frequenza minore', () => {
    each('arch.cpu', 3, (q) => {
      const [gA, cA, gB, cB] = nums(q.stem);
      const [a, b] = [cA! / gA!, cB! / gB!];
      expect(q.answer.startsWith(a < b ? 'A,' : 'B,'), q.stem).toBe(true);
      expect(nums(q.answer)[0]).toBeCloseTo(Math.max(a, b) / Math.min(a, b), 1);
    });
  });
});

describe('arch.indirizzi', () => {
  it('d1: 2ⁿ byte e viceversa', () => {
    each('arch.indirizzi', 1, (q) => {
      if (q.stem.startsWith('Il bus')) {
        expect(sizes(q.answer)).toEqual([1n << BigInt(nums(q.stem)[0]!)]);
      } else expect(1n << BigInt(nums(q.answer)[0]!)).toBe(sizes(q.stem)[0]);
    });
  });
  it('d2: indirizzi × byte per parola', () => {
    each('arch.indirizzi', 2, (q) => {
      const [n, w] = nums(q.stem);
      expect(sizes(q.answer)).toEqual([(1n << BigInt(n!)) * BigInt(w!)]);
    });
  });
  it('d3: k linee in più ⇒ 2ᵏ volte', () => {
    each('arch.indirizzi', 3, (q) => {
      const [from, k] = nums(q.stem);
      expect(sizes(q.answer)).toEqual([1n << BigInt(from!), 1n << BigInt(from! + k!)]);
    });
  });
});

describe('tlb.copertura', () => {
  it('d1: voci × pagina; d2: working set / pagina', () => {
    each('tlb.copertura', 1, (q) =>
      expect(sizes(q.answer)[0]).toBe(BigInt(nums(q.stem)[0]!) * sizes(q.stem)[0]!),
    );
    each('tlb.copertura', 2, (q) => {
      const [ws, page] = sizes(q.stem);
      expect(BigInt(nums(q.answer)[0]!)).toBe(ws! / page!);
    });
  });
  it('d3: somma delle due coperture', () => {
    each('tlb.copertura', 3, (q) => {
      const [small, , huge] = nums(q.stem);
      expect(nums(q.answer)[0]).toBeCloseTo((small! * 4) / 1024 + huge! * 2, 2);
    });
  });
});

describe('fsi.limiti', () => {
  it('d1: 2ⁿ blocchi × dimensione', () => {
    each('fsi.limiti', 1, (q) =>
      expect(sizes(q.answer)[0]).toBe((1n << BigInt(nums(q.stem)[0]!)) * sizes(q.stem)[0]!),
    );
  });
  it('d2: bit del numero di blocco, oppure dati coperti da una bitmap', () => {
    each('fsi.limiti', 2, (q) => {
      if (q.stem.startsWith('Si vuole')) {
        const [vol, block] = sizes(q.stem);
        expect(1n << BigInt(nums(q.answer)[0]!)).toBe(vol! / block!);
      } else {
        const [block] = sizes(q.stem);
        expect(sizes(q.answer)[0]).toBe(block! * 8n * block!);
      }
    });
  });
  it('d3: extent × blocchi × dimensione', () => {
    each('fsi.limiti', 3, (q) => {
      const [k, , len] = nums(q.stem);
      expect(sizes(q.answer)[0], q.stem).toBe(
        BigInt(k!) * (1n << BigInt(len!)) * sizes(q.stem)[0]!,
      );
    });
  });
});

describe('sem.valore: POSIX se non è chiesto altro', () => {
  it('d1 e d2 dichiarano POSIX e non danno mai un valore negativo', () => {
    for (const d of [1, 2] as const)
      each('sem.valore', d, (q) => {
        expect(q.stem).toContain('POSIX');
        expect(q.answer).not.toContain('−');
      });
  });
  it('d3 nomina Dijkstra e dà v − w + p', () => {
    each('sem.valore', 3, (q) => {
      expect(q.stem).toContain('Dijkstra');
      const [v, w, p] = nums(q.stem);
      const value = v! - w! + p!;
      expect(q.answer).toBe(
        `Valore ${value < 0 ? `−${-value}` : value}, bloccati ${Math.max(0, -value)}`,
      );
    });
  });
});

it('ogni calcolo breve ha 4 distrattori distinti e 4 note a ogni difficoltà', () => {
  for (const kind of Object.keys(GENERATORS))
    for (const d of DIFFICULTIES)
      each(kind, d, (q) => {
        expect(new Set([q.answer, ...q.distractors]).size).toBe(5);
        expect(q.notes).toHaveLength(4);
      });
});
