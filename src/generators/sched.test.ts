import { describe, expect, it } from 'vitest';
import { DIFFICULTIES, validateItem } from '../engine/question';
import { rng } from '../engine/rng';
import type { Proc } from '../engine/scheduling';
import { GENERATORS, buildSched, solveSpec, type SchedKind } from './sched';
import { fmt } from './util';

const KINDS: SchedKind[] = ['sched.fcfs', 'sched.sjf', 'sched.srtf', 'sched.rr', 'sched.io'];

/** Ricostruisce i processi dalla tabella Markdown dello stem. */
function parseProcs(stem: string): Proc[] {
  return stem
    .split('\n')
    .filter((l) => /^\| P\d+ \|/.test(l))
    .map((l) => {
      const [id, arr, b] = l
        .slice(1, -1)
        .split('|')
        .map((c) => c.trim());
      const bursts = [...b!.matchAll(/(\d+)/g)].map((m) => Number(m[1]));
      return { id: id!, arrival: Number(arr), bursts };
    });
}

describe('generatori sched.*', () => {
  for (const kind of KINDS) {
    it(`${kind}: risposta = valore ricalcolato dal motore sui dati dello stem`, () => {
      for (const d of DIFFICULTIES) {
        for (let seed = 1; seed <= 100; seed++) {
          const { spec, data } = buildSched(kind, rng(seed * 7919 + d), d);
          expect(validateItem({ ...data, kind })).toEqual([]);
          const parsed = parseProcs(data.stem);
          expect(parsed).toEqual(spec.procs);
          expect(parsed.length).toBe(d + 2);
          const decimals = spec.metric.startsWith('avg') ? 2 : 0;
          expect(data.answer).toBe(`${fmt(solveSpec({ ...spec, procs: parsed }), decimals)} ms`);
          expect(data.distractors.every((x) => x.endsWith(' ms'))).toBe(true);
          expect(data.notes?.every((n) => !!n)).toBe(true);
          expect(data.explanation).toContain('```');
          expect(data.sourceRef).toBe('Lez. 2.2');
          if (kind === 'sched.rr') {
            expect(spec.quantum).toBeGreaterThanOrEqual(2);
            expect(spec.quantum).toBeLessThanOrEqual(4);
          }
          if (kind === 'sched.io') expect(spec.procs.some((p) => p.bursts.length > 1)).toBe(true);
        }
      }
    });

    it(`${kind}: registrato e deterministico`, () => {
      const g = GENERATORS[kind]!;
      expect(g(rng(5), 2)).toEqual(g(rng(5), 2));
    });
  }
});
