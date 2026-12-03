import { describe, expect, it } from 'vitest';
import { DIFFICULTIES, validateItem } from '../engine/question';
import { rng } from '../engine/rng';
import { simulate } from '../engine/fork';
import { cacheCase, forkAnswer, forkCase, GENERATORS, ptrCase } from './basics';

const SEEDS = 100;

describe('proc.fork', () => {
  for (const d of DIFFICULTIES) {
    it(`risposta = simulazione del motore (diff. ${d})`, () => {
      for (let seed = 1; seed <= SEEDS; seed++) {
        const c = forkCase(rng(seed), d);
        const s = simulate(c.prog);
        const exp =
          c.ask === 'total' ? s.processes : c.ask === 'created' ? s.processes - 1 : s.lines;
        expect(forkAnswer(c)).toBe(exp);
        const q = GENERATORS['proc.fork']!(rng(seed), d);
        expect(q.answer, `seed ${seed}`).toBe(String(exp));
        expect(q.stem).toContain('```c');
        expect(validateItem({ ...q, kind: 'proc.fork' })).toEqual([]);
      }
    });
  }
  it('a diff. 3 compaiono && o ||', () => {
    let found = false;
    for (let seed = 1; seed <= SEEDS && !found; seed++)
      found = /fork\(\) [!=>]=? 0 (&&|\|\|)/.test(GENERATORS['proc.fork']!(rng(seed), 3).stem);
    expect(found).toBe(true);
  });
});

describe('arch.cache', () => {
  for (const d of DIFFICULTIES) {
    it(`risposta ricalcolata indipendentemente (diff. ${d})`, () => {
      for (let seed = 1; seed <= SEEDS; seed++) {
        const s = cacheCase(rng(seed), d);
        const q = GENERATORS['arch.cache']!(rng(seed), d);
        let exp: string;
        switch (s.type) {
          case 'amat': {
            const m =
              s.model === 'sequenziale'
                ? s.tc + (1 - s.hp / 100) * s.tm
                : (s.hp * s.tc + (100 - s.hp) * s.tm) / 100;
            exp = `${m.toFixed(2)} ns`;
            break;
          }
          case 'amat2':
            exp = `${(s.t1 + ((100 - s.h1) / 100) * (s.t2 + ((100 - s.h2) / 100) * s.tm)).toFixed(2)} ns`;
            break;
          case 'hit':
            exp = `${s.hp.toFixed(1)} %`;
            break;
          case 'bytes':
            exp = `${s.x * 1024} byte`;
            break;
          case 'lines':
            exp = String((s.x * 1024) / s.line);
            break;
          case 'ratio':
            exp = String((s.y * 1024) / s.x);
            break;
          case 'addr':
            exp = `${30 + Math.log2(s.gib)} bit`;
            break;
        }
        expect(q.answer, `seed ${seed} ${s.type}`).toBe(exp);
        expect(validateItem({ ...q, kind: 'arch.cache' })).toEqual([]);
      }
    });
  }
});

describe('c.puntatori', () => {
  const size = { char: 1, short: 2, int: 4, double: 8 } as const;
  for (const d of DIFFICULTIES) {
    it(`risposta ricalcolata indipendentemente (diff. ${d})`, () => {
      for (let seed = 1; seed <= SEEDS; seed++) {
        const s = ptrCase(rng(seed), d);
        const q = GENERATORS['c.puntatori']!(rng(seed), d);
        const h = (n: number) =>
          '0x' + (s.upper ? n.toString(16).toUpperCase() : n.toString(16)).padStart(8, '0');
        let exp: string;
        switch (s.type) {
          case 'add':
            exp = h(s.base + s.k * size[s.t]);
            break;
          case 'elem2d':
            exp = h(s.base + (s.i * s.cols + s.j) * size[s.t]);
            break;
          case 'diff':
            exp = String((s.j - s.i) * (s.bytes ? size[s.t] : 1));
            break;
          case 'sizeof': {
            const tot = s.dims.reduce((a, b) => a * b, size[s.t]);
            exp = String(s.what === 'all' ? tot : s.what === 'row' ? tot / s.dims[0]! : s.dims[0]);
            break;
          }
          case 'value':
            exp = String(s.arr[s.s1 + (s.step ? 1 : 0) + s.k]);
            break;
        }
        expect(q.answer, `seed ${seed} ${s.type}`).toBe(exp);
        expect(validateItem({ ...q, kind: 'c.puntatori' })).toEqual([]);
      }
    });
  }
  it('indirizzi con maiuscole/minuscole coerenti', () => {
    for (let seed = 1; seed <= SEEDS; seed++) {
      const q = GENERATORS['c.puntatori']!(rng(seed), 2);
      const opts = [q.answer, ...q.distractors].filter((o) => o.startsWith('0x'));
      if (opts.length === 0) continue;
      const lower = opts.every((o) => o === o.toLowerCase());
      const upper = opts.every((o) => o.slice(2) === o.slice(2).toUpperCase());
      expect(lower || upper).toBe(true);
    }
  });
});
