import { describe, expect, it } from 'vitest';
import * as cache from '../../src/engine/cache';
import * as ptr from '../../src/engine/pointers';
import { simulate } from '../../src/engine/fork';
import type { Stmt } from '../../src/engine/fork';
import { schedule } from '../../src/engine/scheduling';
import type { Policy, Proc, SchedResult } from '../../src/engine/scheduling';
import * as adv from '../../src/engine/sched-advanced';
import { cpuTimeMs, pow2Bytes } from '../../src/generators/brevi';
import fondamenti from './guida.fondamenti.md?raw';
import fork from './guida.fork.md?raw';
import scheduling from './guida.scheduling.md?raw';
import schedAvanzato from './guida.sched-avanzato.md?raw';

/** Normalizza gli spazi (Prettier allinea le tabelle) e rende confrontabili i testi. */
const norm = (s: string): string => s.replace(/[ \t]+/g, ' ');
/** Numero con al più `d` decimali, senza zeri finali e con punto decimale. */
const num = (x: number, d = 2): string => String(Number(x.toFixed(d)));
const fixed = (x: number, d = 2): string => x.toFixed(d);
const hex = (n: number): string => `0x${n.toString(16)}`;

function has(md: string, ...parts: string[]): void {
  const t = norm(md);
  for (const p of parts) expect(t).toContain(p);
}

describe('guida fondamenti: arch-cache', () => {
  it('numeri dell’esempio', () => {
    expect(cache.amat(0.92, 2, 80)).toBeCloseTo(8.4, 9);
    has(fondamenti, `T = 2 + 0.08·80 = ${num(cache.amat(0.92, 2, 80))} ns`);
    has(fondamenti, `0.92·2 + 0.08·80 = ${num(cache.amat(0.92, 2, 80, 'parallelo'))} ns`);
    const h = cache.requiredHitRate(6, 2, 100);
    has(fondamenti, `h = ${num(h)} (${num(h * 100, 0)} %)`, `(6 − 2)/100 = ${num(1 - h)}`);
    has(fondamenti, `h ≈ ${num(cache.requiredHitRate(6, 2, 100, 'parallelo') * 100)} %`);
    has(fondamenti, `T = 1 + 0.1·(10 + 0.25·120) = ${num(cache.amat2(0.9, 1, 0.75, 10, 120))} ns`);
    has(fondamenti, `contiene ${cache.toBytes(4, 'KiB')} byte`);
    has(fondamenti, `ha ${cache.cacheLines(cache.toBytes(32, 'KiB'), 64)} linee`);
  });
});

describe('guida fondamenti: c-puntatori', () => {
  it('indirizzi e dimensioni', () => {
    has(
      fondamenti,
      `${hex(0x1000)}. Allora \`p + 5\` = ${hex(0x1000)} + 5·4 = ${hex(ptr.ptrAdd(0x1000, 5, 'int'))}`,
    );
    const lin = 2 * 6 + 3;
    const addr = ptr.elemAddr2D(0x2000, 2, 3, 6, 'double');
    has(fondamenti, `2·6 + 3 = ${lin}`, `${lin}·8 = ${lin * 8} byte, indirizzo ${hex(addr)}`);
    const d = ptr.ptrDiff(0x1030, 0x1000, 'int');
    has(fondamenti, `\`q - p\` = ${0x1030 - 0x1000}/4 = ${d} elementi`);
    has(fondamenti, `3·5·2 = ${ptr.arraySize('short', [3, 5])} byte`);
    has(fondamenti, `\`a[4]\` = ${ptr.valueAt([10, 20, 30, 40, 50, 60], 1, 3)}`);
  });
});

describe('guida fork', () => {
  const A: Stmt[] = [
    { t: 'fork' },
    { t: 'if', cond: { k: 'fork', cmp: '== 0' }, then: [{ t: 'print', s: 'A' }] },
    { t: 'print', s: 'B' },
  ];
  const B: Stmt[] = [
    { t: 'for', n: 3, body: [{ t: 'fork' }] },
    { t: 'print', s: 'X' },
  ];
  const C: Stmt[] = [
    { t: 'assign' },
    {
      t: 'if',
      cond: { k: 'pid', cmp: '== 0' },
      then: [{ t: 'fork' }, { t: 'print', s: 'F' }],
      else: [{ t: 'print', s: 'P' }],
    },
    { t: 'print', s: 'E' },
  ];
  it('primo programma', () => {
    const s = simulate(A);
    const naive = simulate(A, { allTrue: true });
    expect([s.processes, s.forkCalls, s.lines]).toEqual([4, 3, 6]);
    has(fork, `si arriva a ${s.processes} processi totali e ${s.forkCalls} fork eseguite`);
    has(fork, `Righe totali: ${s.lines} (${s.perLabel.A} di A e ${s.perLabel.B} di B)`);
    has(fork, `Solo i ${s.perLabel.A} figli`, `tutti e ${s.perLabel.B} stampano B`);
    has(fork, `si conterebbero ${naive.lines} righe`);
  });
  it('secondo programma', () => {
    const s = simulate(B);
    has(fork, `Le fork eseguite sono 1 + 2 + 4 = ${s.forkCalls}`);
    has(fork, `i processi totali ${s.processes} e le righe stampate ${s.lines}`);
  });
  it('terzo programma', () => {
    const s = simulate(C);
    has(fork, `Processi totali ${s.processes}, righe ${s.lines}`);
    has(fork, `${s.perLabel.E} di E, ${s.perLabel.F} di F, ${s.perLabel.P} di P`);
  });
});

describe('guida scheduling', () => {
  const procs: Proc[] = [
    { id: 'P1', arrival: 0, bursts: [7] },
    { id: 'P2', arrival: 2, bursts: [4] },
    { id: 'P3', arrival: 3, bursts: [1] },
    { id: 'P4', arrival: 5, bursts: [3] },
  ];
  const gantt = (r: SchedResult): string =>
    '| ' + r.timeline.map((s) => `${s.pid} ${s.start}–${s.end}`).join(' | ') + ' |';
  const rows = (r: SchedResult): string[] =>
    r.metrics.map((m) => `| ${m.id} | ${m.completion} | ${m.turnaround} | ${m.waiting} |`);
  const run = (policy: Policy, quantum?: number): SchedResult =>
    schedule(procs, { policy, ...(quantum ? { quantum } : {}) });

  it('tabella dei dati', () => {
    for (const p of procs) has(scheduling, `| ${p.id} | ${p.arrival} | ${p.bursts[0]} |`);
  });
  it('FCFS', () => {
    const r = run('fcfs');
    has(scheduling, gantt(r), ...rows(r));
    const w = r.metrics.map((m) => m.waiting);
    has(scheduling, `Attesa media = (${w.join(' + ')})/4 = ${num(r.avg.waiting)}`);
    has(scheduling, `Turnaround medio = ${num(r.avg.turnaround)}`);
  });
  it('SJF', () => {
    const r = run('sjf');
    has(scheduling, gantt(r), ...rows(r));
    const w = r.metrics.map((m) => m.waiting);
    has(scheduling, `Attesa media = (${w.join(' + ')})/4 = ${num(r.avg.waiting)}`);
    expect(r.timeline.map((s) => s.pid)).toEqual(['P1', 'P3', 'P4', 'P2']);
    has(scheduling, 'vince P3, poi P4, infine P2');
  });
  it('SRTF', () => {
    const r = run('srtf');
    has(scheduling, gantt(r), ...rows(r));
    has(
      scheduling,
      `Attesa media = ${num(r.avg.waiting)}`,
      `Risposta media = ${num(r.avg.response)}`,
    );
    // residui citati nel testo, ricavati dal diagramma: burst − CPU già ricevuta prima di t
    const residual = (id: string, burst: number, t: number): number =>
      burst -
      r.timeline
        .filter((s) => s.pid === id)
        .reduce((acc, s) => acc + Math.max(0, Math.min(s.end, t) - s.start), 0);
    has(
      scheduling,
      `P1 ha residuo ${residual('P1', 7, 2)}`,
      `P2 ha residuo ${residual('P2', 4, 3)}`,
      `P2 ha residuo ${residual('P2', 4, 5)}`,
    );
  });
  it('Round Robin q = 3', () => {
    const r = run('rr', 3);
    has(scheduling, gantt(r), ...rows(r), 'Quanto q = 3 ms');
    has(
      scheduling,
      `Attesa media = ${num(r.avg.waiting)}`,
      `Risposta media = ${num(r.avg.response)}`,
    );
  });
  it('burst CPU e I/O', () => {
    const io: Proc[] = [
      { id: 'P1', arrival: 0, bursts: [3, 4, 2] },
      { id: 'P2', arrival: 1, bursts: [5] },
      { id: 'P3', arrival: 2, bursts: [2, 3, 1] },
    ];
    const r = schedule(io, { policy: 'fcfs' });
    has(scheduling, gantt(r), ...rows(r));
    const w = r.metrics.map((m) => m.waiting);
    has(scheduling, `Attesa media = (${w.join(' + ')})/3 ≈ ${num(r.avg.waiting)}`);
    expect(r.timeline.some((s) => s.pid === 'idle' && s.start === 12 && s.end === 13)).toBe(true);
    has(scheduling, 'P1 arriva a 0 con CPU 3, I/O 4, CPU 2', 'P2 arriva a 1 con CPU 5');
    has(scheduling, 'P3 arriva a 2 con CPU 2, I/O 3, CPU 1');
  });
});

describe('guida scheduling avanzato', () => {
  it('MLFQ', () => {
    const levels = [
      { allotment: 2, slice: 2 },
      { allotment: 4, slice: 4 },
      { allotment: Infinity, slice: Infinity },
    ];
    const jobs = [
      { id: 'A', arrival: 0, burst: 9 },
      { id: 'B', arrival: 3, burst: 3 },
      { id: 'C', arrival: 4, burst: 2 },
    ];
    const g = (r: ReturnType<typeof adv.simulateMlfq>): string =>
      '| ' + r.segments.map((s) => `${s.job} Q${s.level} ${s.start}–${s.end}`).join(' | ') + ' |';
    const plain = adv.simulateMlfq(jobs, { levels });
    has(schedAvanzato, g(plain));
    const d = plain.demotions;
    expect(d.map((x) => [x.job, x.t])).toEqual([
      ['A', 2],
      ['B', 5],
      ['A', 10],
    ]);
    has(
      schedAvanzato,
      'retrocesso a Q1 a t = 2',
      'B è retrocesso a t = 5',
      'a t = 10 ha consumato 4 ms',
    );
    const c = plain.completion;
    has(schedAvanzato, `Completamenti: C = ${c.C}, B = ${c.B}, A = ${c.A}`);
    const boosted = adv.simulateMlfq(jobs, { levels, boost: 10 });
    has(schedAvanzato, g(boosted), 'ogni 10 ms', 'a t = 10');
    expect(boosted.boosts).toEqual([10]);
    const b = boosted.completion;
    has(schedAvanzato, `I completamenti diventano C = ${b.C}, B = ${b.B}, A = ${b.A}`);
  });

  it('decay', () => {
    const tr = adv.decayTrace(120, 24, [8, 0, 4]);
    has(
      schedAvanzato,
      'base = 120 e cpu_usage = 24',
      'Usa 8 tick nel secondo 1',
      '4 nel secondo 3',
    );
    tr.usage.forEach((u, i) => has(schedAvanzato, `| ${i} | ${u} | ${tr.priority[i]} |`));
    const noHalve = adv.decayTrace(120, 24, [8, 0, 4], { halve: false });
    has(schedAvanzato, `P = ${noHalve.priority[3]} al terzo secondo`);
  });

  it('lottery', () => {
    const t = [30, 10, 60];
    const total = t.reduce((a, b) => a + b, 0);
    const ids = ['A', 'B', 'C'];
    const ranges = adv.lotteryRanges(t);
    const probs = adv.lotteryProbabilities(t);
    has(schedAvanzato, `Biglietti A 30, B 10, C 60 (totale ${total})`);
    ranges.forEach((r, i) =>
      has(schedAvanzato, `| ${ids[i]} | [${r.from}, ${r.to}] | ${num(probs[i]!)} |`),
    );
    const draws = [5, 31, 40, 41, 100, 77, 30];
    const winners = draws.map((x) => ids[adv.lotteryWinner(t, x)]!);
    const wins = adv.lotteryWins(t, draws);
    has(schedAvanzato, `Estrazioni ${draws.join(', ')}: vincono ${winners.join(', ')}`);
    has(schedAvanzato, `A ${wins[0]}, B ${wins[1]}, C ${wins[2]} quanti`);
    has(schedAvanzato, `Su 50 quanti C ne riceve in media ${adv.expectedQuanta(t, 2, 50)}`);
    const g = adv.currencyToGlobal(200, [3, 1]);
    has(schedAvanzato, `ottengono ${g[0]} e ${g[1]} globali`);
    has(schedAvanzato, `U ≈ ${num(adv.unfairness(18, 22))}`);
  });

  it('stride', () => {
    const procs = [
      { id: 'A', tickets: 100 },
      { id: 'B', tickets: 50 },
      { id: 'C', tickets: 25 },
    ];
    const W = 1000;
    has(
      schedAvanzato,
      `A 100 biglietti (stride ${adv.strideOf(W, 100)}), B 50 (stride ${adv.strideOf(W, 50)}), C 25 (stride ${adv.strideOf(W, 25)})`,
    );
    const run = adv.strideRun(procs, 8, { W });
    run.forEach((s, i) =>
      has(
        schedAvanzato,
        `| ${i + 1} | ${s.winner} | ${s.passes.A} | ${s.passes.B} | ${s.passes.C} |`,
      ),
    );
    expect(adv.newcomerPass([40, 30, 70])).toBe(30);
    has(schedAvanzato, 'pass 40, 30 e 70, il nuovo processo parte da 30');
  });

  it('CFS', () => {
    const w = (n: number): number => adv.niceWeight(n);
    has(schedAvanzato, `nice −5 → ${w(-5)}, nice 0 → ${w(0)}, nice 5 → ${w(5)}`);
    has(schedAvanzato, `nice 5 (w = ${w(5)}) esegue 6 ms`);
    has(schedAvanzato, `6 · 1024/${w(5)} ≈ ${num(adv.deltaVruntime(6, w(5)))} ms`);
    const slice = adv.cfsTimeSlice(10, 12, 1.5);
    has(schedAvanzato, `12/10 = ${12 / 10} < 1.5, quindi lo slice è ${slice} ms`);
    const sh = adv.cfsShares([w(0), w(5)]);
    has(schedAvanzato, `quote ${num(sh[0]! * 100)} % e ${num(sh[1]! * 100)} %`);
    has(schedAvanzato, `max(40, ${60 - 12}) = ${adv.wakeupVruntime(40, 60, 12)} ms`);
    const procs = [
      { id: 'A', weight: w(0) },
      { id: 'B', weight: w(-5) },
    ];
    has(schedAvanzato, `A (nice 0, w = ${w(0)}) e B (nice −5, w = ${w(-5)}), Δt = 3 ms`);
    const run = adv.cfsRun(procs, 6, 3);
    run.forEach((s, i) =>
      has(
        schedAvanzato,
        `| ${i + 1} | ${s.winner} | ${fixed(s.vruntimes.A!)} | ${fixed(s.vruntimes.B!)} |`,
      ),
    );
    const ign = adv.cfsRun(procs, 6, 3, 'ignore').map((s) => s.winner);
    has(schedAvanzato, `la sequenza sarebbe ${ign.join(', ')}`);
  });
});

describe('guida fondamenti: arch-cpu e arch-indirizzi', () => {
  it('CPI medio, tempo di CPU e confronto', () => {
    const cpi = 0.5 * 1 + 0.3 * 5 + 0.2 * 2;
    has(
      fondamenti,
      `| 0.5·1 + 0.3·5 + 0.2·2 | ${num(cpi)} |`,
      `${num(900 * cpi)} · 10<sup>6</sup>`,
    );
    has(fondamenti, `**${num(cpuTimeMs(900, cpi, 3))} ms**`);
    has(fondamenti, `4/4 = 1 ns contro ${num(cpi)}/3 = ${num(cpi / 3)} ns`);
    has(fondamenti, `**${num(1 / (cpi / 3))}** volte`);
  });
  it('memoria indirizzabile', () => {
    for (const bits of [27, 29]) has(fondamenti, `**${pow2Bytes(bits)}**`);
    expect(pow2Bytes(33)).toBe('8 GiB');
    has(fondamenti, '| Bit per indirizzare 8 GiB |', '**33 bit**');
    has(fondamenti, `da ${pow2Bytes(27)} a **${pow2Bytes(30)}**`);
  });
});
