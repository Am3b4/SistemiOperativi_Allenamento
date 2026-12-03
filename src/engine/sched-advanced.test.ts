import { describe, expect, it } from 'vitest';
import {
  NICE_WEIGHTS,
  bestPriority,
  cfsRun,
  cfsShares,
  cfsTimeSlice,
  cfsWeightedSlice,
  currencyToGlobal,
  decayPriority,
  decayTrace,
  deltaVruntime,
  expectedQuanta,
  lotteryProbabilities,
  lotteryRanges,
  lotteryWinner,
  lotteryWins,
  newcomerPass,
  niceWeight,
  simulateMlfq,
  strideOf,
  strideRun,
  unfairness,
  wakeupVruntime,
} from './sched-advanced';

const Q3 = [
  { allotment: 2, slice: 1 },
  { allotment: 4, slice: 2 },
  { allotment: Infinity, slice: Infinity },
];

describe('MLFQ', () => {
  it('due job CPU-bound, allotment cumulativo', () => {
    const r = simulateMlfq(
      [
        { id: 'P', arrival: 0, burst: 7 },
        { id: 'Q', arrival: 0, burst: 3 },
      ],
      { levels: Q3 },
    );
    expect(r.completion).toEqual({ Q: 7, P: 10 });
    expect(r.demotions).toEqual([
      { t: 3, job: 'P', from: 0, to: 1 },
      { t: 4, job: 'Q', from: 0, to: 1 },
      { t: 9, job: 'P', from: 1, to: 2 },
    ]);
    expect(r.segments.map((s) => `${s.start}-${s.end}${s.job}${s.level}`)).toEqual([
      '0-1P0',
      '1-2Q0',
      '2-3P0',
      '3-4Q0',
      '4-6P1',
      '6-7Q1',
      '7-9P1',
      '9-10P2',
    ]);
  });

  it('un arrivo prelaziona un job di coda inferiore', () => {
    const jobs = [
      { id: 'X', arrival: 0, burst: 10 },
      { id: 'Y', arrival: 5, burst: 1 },
    ];
    const r = simulateMlfq(jobs, { levels: Q3 });
    expect(r.completion).toEqual({ Y: 6, X: 11 });
    expect(r.runningAt(5)).toBe('Y');
    const np = simulateMlfq(jobs, { levels: Q3, preempt: false });
    expect(np.completion).toEqual({ Y: 7, X: 11 });
  });

  it('priority boost: ordine alfabetico e reset degli allotment', () => {
    const r = simulateMlfq(
      [
        { id: 'A', arrival: 0, burst: 8 },
        { id: 'B', arrival: 0, burst: 8 },
      ],
      {
        levels: [
          { allotment: 2, slice: 2 },
          { allotment: Infinity, slice: Infinity },
        ],
        boost: 6,
      },
    );
    expect(r.boosts).toEqual([6, 12]);
    expect(r.completion).toEqual({ A: 12, B: 16 });
    expect(r.levelAt('A', 5)).toBe(1);
    expect(r.levelAt('A', 6)).toBe(0);
    expect(r.levelAt('B', 2)).toBe(0);
    expect(r.levelAt('A', 12)).toBeNull();
    expect(r.levelAt('B', 12)).toBe(0);
  });

  it('arrivo e rotazione di slice allo stesso istante: l’arrivo passa prima', () => {
    const r = simulateMlfq(
      [
        { id: 'X', arrival: 0, burst: 4 },
        { id: 'Y', arrival: 2, burst: 1 },
      ],
      {
        levels: [
          { allotment: 10, slice: 2 },
          { allotment: Infinity, slice: Infinity },
        ],
      },
    );
    expect(r.completion).toEqual({ Y: 3, X: 5 });
  });

  it('CPU inattiva prima del primo arrivo', () => {
    const r = simulateMlfq([{ id: 'Z', arrival: 5, burst: 2 }], { levels: Q3 });
    expect(r.completion).toEqual({ Z: 7 });
    expect(r.runningAt(0)).toBeNull();
    expect(r.levelAt('Z', 4)).toBeNull();
    expect(r.segments[0]).toMatchObject({ start: 5, end: 7 });
  });

  it('il tempo totale CPU coincide con la somma dei burst', () => {
    const jobs = [
      { id: 'A', arrival: 0, burst: 9 },
      { id: 'B', arrival: 1, burst: 5 },
      { id: 'C', arrival: 3, burst: 7 },
    ];
    const r = simulateMlfq(jobs, { levels: Q3, boost: 8 });
    const busy = r.segments.reduce((a, s) => a + s.end - s.start, 0);
    expect(busy).toBe(21);
  });

  it('input non valido', () => {
    expect(() => simulateMlfq([{ id: 'A', arrival: 0, burst: 0 }], { levels: Q3 })).toThrow();
    expect(() => simulateMlfq([], { levels: [] })).toThrow();
  });
});

describe('priorità con decadimento', () => {
  it('un secondo di inattività dimezza cpu_usage', () => {
    expect(decayTrace(128, 40, [0]).priority).toEqual([148, 138]);
    expect(decayPriority(100, 10)).toBe(105);
  });
  it('tick eseguiti e due secondi', () => {
    const t = decayTrace(120, 24, [4, 0]);
    expect(t.usage).toEqual([24, 14, 7]);
    expect(t.priority).toEqual([132, 127, 123.5]);
  });
  it('errori tipici: nessun dimezzamento', () => {
    const t = decayTrace(120, 24, [4, 0], { halve: false });
    expect(t.usage).toEqual([24, 28, 28]);
    expect(t.priority[2]).toBe(134);
    expect(decayTrace(120, 24, [0], { divisor: 1 }).priority[1]).toBe(132);
  });
  it('bestPriority: minimo, a parità il primo', () => {
    expect(bestPriority([140, 133, 133, 150])).toBe(1);
    expect(() => bestPriority([])).toThrow();
  });
});

describe('lottery', () => {
  const t = [10, 30, 60];
  it('probabilità e intervalli', () => {
    expect(lotteryProbabilities(t)).toEqual([0.1, 0.3, 0.6]);
    expect(lotteryRanges(t)).toEqual([
      { from: 1, to: 10 },
      { from: 11, to: 40 },
      { from: 41, to: 100 },
    ]);
  });
  it('vincitore ai bordi e fuori range', () => {
    expect([1, 10, 11, 40, 41, 100].map((d) => lotteryWinner(t, d))).toEqual([0, 0, 1, 1, 2, 2]);
    expect(() => lotteryWinner(t, 0)).toThrow(RangeError);
    expect(() => lotteryWinner(t, 101)).toThrow(RangeError);
  });
  it('conteggio vittorie e quanti attesi', () => {
    expect(lotteryWins(t, [5, 50, 11, 99, 100, 40])).toEqual([1, 2, 3]);
    expect(expectedQuanta(t, 2, 50)).toBeCloseTo(30);
  });
  it('valute e unfairness', () => {
    expect(currencyToGlobal(80, [1, 3])).toEqual([20, 60]);
    expect(unfairness(3, 9)).toBeCloseTo(1 / 3);
    expect(unfairness(9, 3)).toBeCloseTo(1 / 3);
    expect(unfairness(0, 5)).toBe(0);
    expect(unfairness(0, 0)).toBe(1);
  });
  it('biglietti non validi', () => {
    expect(() => lotteryProbabilities([0, 5])).toThrow();
    expect(() => lotteryProbabilities([])).toThrow();
  });
});

describe('stride', () => {
  const procs = [
    { id: 'A', tickets: 20 },
    { id: 'B', tickets: 50 },
    { id: 'C', tickets: 100 },
  ];
  it('stride = W / biglietti', () => {
    expect(strideOf(1000, 40)).toBe(25);
    expect(() => strideOf(1000, 0)).toThrow();
  });
  it('sequenza con spareggio sul primo in elenco', () => {
    const s = strideRun(procs, 10, { W: 1000 });
    expect(s.map((x) => x.winner).join('')).toBe('ABCCBCCBCA');
    expect(s[9]!.passes).toEqual({ A: 100, B: 60, C: 50 });
  });
  it('spareggio sull’ultimo e pass += biglietti', () => {
    const last = strideRun(procs, 3, { W: 1000, tie: 'last' });
    expect(last.map((x) => x.winner).join('')).toBe('CBA');
    const inv = strideRun(procs, 4, { W: 1000, advance: 'tickets' });
    expect(inv.map((x) => x.winner).join('')).toBe('ABCA');
  });
  it('nuovo processo: pass minimo', () => {
    expect(newcomerPass([450, 500])).toBe(450);
    expect(newcomerPass([])).toBe(0);
  });
  it('quote asintotiche proporzionali ai biglietti', () => {
    const s = strideRun(procs, 1700, { W: 1000 });
    const n = (id: string) => s.filter((x) => x.winner === id).length;
    expect(n('A') / 1700).toBeCloseTo(20 / 170, 2);
    expect(n('C') / 1700).toBeCloseTo(100 / 170, 2);
  });
});

describe('CFS', () => {
  it('tabella dei pesi', () => {
    expect(NICE_WEIGHTS).toHaveLength(40);
    expect([-20, -5, 0, 5, 10, 19].map(niceWeight)).toEqual([88761, 3121, 1024, 335, 110, 15]);
    expect(() => niceWeight(20)).toThrow(RangeError);
    expect(() => niceWeight(1.5)).toThrow(RangeError);
  });
  it('Δvruntime', () => {
    expect(deltaVruntime(10, 1024)).toBe(10);
    expect(deltaVruntime(8, 512)).toBe(16);
    expect(deltaVruntime(4, 335)).toBeCloseTo(12.2269, 3);
  });
  it('time slice con min_granularity', () => {
    expect(cfsTimeSlice(4, 6, 0.75)).toBe(1.5);
    expect(cfsTimeSlice(20, 6, 0.75)).toBe(0.75);
    expect(cfsTimeSlice(1, 6, 0.75)).toBe(6);
    expect(cfsWeightedSlice(1024, [1024, 3072], 8, 1)).toBe(2);
  });
  it('quote e risveglio', () => {
    expect(cfsShares([1024, 1024, 2048])).toEqual([0.25, 0.25, 0.5]);
    expect(wakeupVruntime(3, 20, 6)).toBe(14);
    expect(wakeupVruntime(18, 20, 6)).toBe(18);
  });
  it('sequenza dei vincitori', () => {
    const procs = [
      { id: 'A', weight: 1024 },
      { id: 'B', weight: 512 },
    ];
    const w = (m?: 'inverse' | 'ignore') =>
      cfsRun(procs, 5, 2, m)
        .map((s) => s.winner)
        .join('');
    expect(w()).toBe('ABAAB');
    expect(w('inverse').slice(0, 4)).toBe('ABBA');
    expect(w('ignore')).toBe('ABABA');
  });
});
