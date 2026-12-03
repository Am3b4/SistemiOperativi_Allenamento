// Il risultato dei generatori sched2.* coincide con il valore ricalcolato dal motore a partire dallo stem.
import { describe, expect, it } from 'vitest';
import { DIFFICULTIES, validateItem, type Difficulty, type QuestionData } from '../engine/question';
import { rng } from '../engine/rng';
import {
  cfsRun,
  cfsTimeSlice,
  decayTrace,
  deltaVruntime,
  lotteryProbabilities,
  niceWeight,
  simulateMlfq,
  strideOf,
  strideRun,
  wakeupVruntime,
} from '../engine/sched-advanced';
import { GENERATORS } from './sched2';

const SEEDS = 100;
const num = (s: string) => parseFloat(s);

function each(kind: string, fn: (q: QuestionData, d: Difficulty) => boolean): number {
  let checked = 0;
  for (const d of DIFFICULTIES)
    for (let seed = 1; seed <= SEEDS; seed++) {
      const q = GENERATORS[kind]!(rng(seed * 7919 + d), d);
      if (fn(q, d)) checked++;
    }
  return checked;
}

describe('sched2: proprietà generali', () => {
  for (const kind of Object.keys(GENERATORS)) {
    it(`${kind}: valido, deterministico, sourceRef`, () => {
      for (const d of DIFFICULTIES)
        for (let seed = 1; seed <= SEEDS; seed++) {
          const a = GENERATORS[kind]!(rng(seed), d);
          const b = GENERATORS[kind]!(rng(seed), d);
          expect(b).toEqual(a);
          expect(validateItem({ ...a, kind })).toEqual([]);
          expect(a.difficulty).toBe(d);
          expect(a.sourceRef).toBe('Lez. 2.3');
          expect(a.notes).toHaveLength(3);
        }
    });
  }
  it('registra le cinque tipologie', () => {
    expect(Object.keys(GENERATORS).sort()).toEqual(
      ['sched2.cfs', 'sched2.decay', 'sched2.lottery', 'sched2.mlfq', 'sched2.stride'].sort(),
    );
  });
});

describe('sched2.mlfq: risposta = motore', () => {
  it('istante di fine', () => {
    const n = each('sched2.mlfq', (q) => {
      const m = /termina il job (\w)\?/.exec(q.stem);
      if (!m) return false;
      const levels = [...q.stem.matchAll(/Q(\d): time slice (\d+) ms, allotment (\d+) ms/g)].map(
        (x) => ({
          slice: +x[2]!,
          allotment: +x[3]!,
        }),
      );
      levels.push({ slice: Infinity, allotment: Infinity });
      const boost = /Ogni (\d+) ms/.exec(q.stem)?.[1];
      const jobs = q.stem
        .split('\n')
        .map((l) => /^\| ([A-H]) \| (\d+) \| (\d+) \|$/.exec(l))
        .filter((x): x is RegExpExecArray => !!x)
        .map((x) => ({ id: x[1]!, arrival: +x[2]!, burst: +x[3]! }));
      const res = simulateMlfq(jobs, { levels, boost: boost ? +boost : undefined });
      expect(num(q.answer)).toBe(res.completion[m[1]!]);
      return true;
    });
    expect(n).toBeGreaterThan(20);
  });
});

describe('sched2.decay: risposta = motore', () => {
  it('priorità dopo k secondi', () => {
    const n = each('sched2.decay', (q) => {
      const m = /base = (\d+) e cpu_usage = (\d+) all/.exec(q.stem);
      if (!m) return false;
      const k = +/secondo (\d+)\?/.exec(q.stem)![1]!;
      const ranTxt = /secondi successivi: (.*)\.\n/.exec(q.stem)?.[1];
      const ran = ranTxt
        ? [...ranTxt.matchAll(/secondo \d+: (\d+)/g)].map((x) => +x[1]!)
        : Array(k).fill(0);
      expect(num(q.answer)).toBeCloseTo(decayTrace(+m[1]!, +m[2]!, ran).priority[k]!, 6);
      return true;
    });
    expect(n).toBeGreaterThan(20);
  });
  it('un secondo di inattività: base 128, usage 40 → 138', () => {
    expect(decayTrace(128, 40, [0]).priority[1]).toBe(138);
  });
});

describe('sched2.lottery: risposta = motore', () => {
  it('probabilità di vittoria', () => {
    const n = each('sched2.lottery', (q) => {
      const m = /Biglietti dei processi: (.*)\. Qual è la probabilità che (\w) vinca/.exec(q.stem);
      if (!m) return false;
      const ps = m[1]!.split(', ').map((s) => s.split(' '));
      const t = ps.map((p) => +p[1]!);
      const i = ps.findIndex((p) => p[0] === m[2]);
      expect(num(q.answer)).toBeCloseTo(lotteryProbabilities(t)[i]! * 100, 1);
      return true;
    });
    expect(n).toBeGreaterThan(10);
  });
  it('unfairness = min/max', () => {
    const n = each('sched2.lottery', (q) => {
      const m = /A ne riceve (\d+) e B (\d+)\./.exec(q.stem);
      if (!m) return false;
      const [a, b] = [+m[1]!, +m[2]!];
      expect(num(q.answer)).toBeCloseTo(Math.min(a, b) / Math.max(a, b), 2);
      return true;
    });
    expect(n).toBeGreaterThan(5);
  });
});

describe('sched2.stride: risposta = motore', () => {
  it('stride e sequenza dei vincitori', () => {
    let seqs = 0;
    const n = each('sched2.stride', (q) => {
      const m = /W = (\d+)\. Processi: ((?:\w \d+ biglietti(?:, )?)+)/.exec(q.stem);
      if (!m) return false;
      const W = +m[1]!;
      const procs = m[2]!
        .replace(/, $/, '')
        .split(', ')
        .map((s) => {
          const x = /^(\w) (\d+) biglietti$/.exec(s)!;
          return { id: x[1]!, tickets: +x[2]! };
        });
      const sx = /stride del processo (\w)\?/.exec(q.stem);
      if (sx) {
        const p = procs.find((x) => x.id === sx[1])!;
        expect(num(q.answer)).toBe(strideOf(W, p.tickets));
        return true;
      }
      const k = /primi (\d+) tick/.exec(q.stem);
      if (k) {
        seqs++;
        const w = strideRun(procs, +k[1]!, { W }).map((s) => s.winner);
        expect(q.answer).toBe(w.join(' → '));
        return true;
      }
      return false;
    });
    expect(n).toBeGreaterThan(30);
    expect(seqs).toBeGreaterThan(10);
  });
  it('pass del nuovo processo = minimo', () => {
    const n = each('sched2.stride', (q) => {
      const m = /Nel sistema ci sono (.*?)\. Entra/.exec(q.stem);
      if (!m) return false;
      const passes = [...m[1]!.matchAll(/pass = (\d+)/g)].map((x) => +x[1]!);
      expect(num(q.answer)).toBe(Math.min(...passes));
      return true;
    });
    expect(n).toBeGreaterThan(5);
  });
});

describe('sched2.cfs: risposta = motore', () => {
  it('Δvruntime, slice, risveglio, sequenza', () => {
    const seen = { dv: 0, slice: 0, wake: 0, seq: 0 };
    each('sched2.cfs', (q) => {
      let m = /nice = (-?\d+) \(peso w = (\d+);.*esegue per (\d+) ms/.exec(q.stem);
      if (m) {
        expect(+m[2]!).toBe(niceWeight(+m[1]!));
        expect(num(q.answer)).toBeCloseTo(deltaVruntime(+m[3]!, +m[2]!), 2);
        seen.dv++;
        return true;
      }
      m = /sched_latency = (\d+) ms e sched_min_granularity = ([\d.]+) ms.*n = (\d+)/.exec(q.stem);
      if (m) {
        expect(num(q.answer)).toBeCloseTo(cfsTimeSlice(+m[3]!, +m[1]!, +m[2]!), 2);
        seen.slice++;
        return true;
      }
      m =
        /vruntime = (\d+) ms\. In quel momento min_vruntime = (\d+) ms e sched_latency = (\d+)/.exec(
          q.stem,
        );
      if (m) {
        expect(num(q.answer)).toBe(wakeupVruntime(+m[1]!, +m[2]!, +m[3]!));
        seen.wake++;
        return true;
      }
      m = /tre processi partono con vruntime = 0: (.*)\. Ad ogni quanto di (\d+) ms/.exec(q.stem);
      if (m) {
        const procs = [...m[1]!.matchAll(/(\w) \(nice = -?\d+, w = (\d+)\)/g)].map((x) => ({
          id: x[1]!,
          weight: +x[2]!,
        }));
        const w = cfsRun(procs, 6, +m[2]!).map((s) => s.winner);
        expect(q.answer).toBe(w.join(' → '));
        seen.seq++;
        return true;
      }
      return false;
    });
    expect(seen.dv).toBeGreaterThan(5);
    expect(seen.slice).toBeGreaterThan(5);
    expect(seen.wake).toBeGreaterThan(5);
    expect(seen.seq).toBeGreaterThan(5);
  });
});
