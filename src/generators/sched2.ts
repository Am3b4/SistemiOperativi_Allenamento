// Generatori della famiglia 'sched2' (Lez. 2.3): MLFQ, decadimento FreeBSD, lottery, stride, CFS.
// Risposte calcolate dal motore `sched-advanced`; distrattori da errori tipici.

import type { Difficulty, Distractors, Generator, Notes, QuestionData } from '../engine/question';
import type { Rng } from '../engine/rng';
import {
  bestPriority,
  cfsRun,
  cfsShares,
  cfsTimeSlice,
  currencyToGlobal,
  decayTrace,
  deltaVruntime,
  expectedQuanta,
  lotteryProbabilities,
  lotteryRanges,
  lotteryWins,
  newcomerPass,
  niceWeight,
  simulateMlfq,
  strideOf,
  strideRun,
  unfairness,
  wakeupVruntime,
  type MlfqJob,
  type MlfqLevel,
  type MlfqResult,
  type StrideProc,
} from '../engine/sched-advanced';
import { decimalsFor, fmt, mdTable, numericOptions, pickDistractors } from './util';

const SOURCE = 'Lez. 2.3';
const IDS = 'ABCDEFGH';

interface Opts {
  distractors: Distractors;
  notes: Notes;
}

/** Opzioni numeriche: i candidati (valore, spiegazione dell'errore) hanno precedenza. */
function numOpts(
  answer: number,
  allCands: [number, string][],
  r: Rng,
  o: { unit?: string; decimals?: number; step?: number; fallbackNote: string },
): Opts & { answer: string } {
  // Una variante può non avere un valore (es. il job non arriva mai in Q2): si scarta.
  const cands = allCands.filter(([v]) => Number.isFinite(v));
  const unit = o.unit ?? '';
  const suffix = unit === '%' ? '%' : unit ? ` ${unit}` : '';
  const res = numericOptions(
    answer,
    cands.map((c) => c[0]),
    r,
    {
      decimals: o.decimals,
      step: o.step,
    },
  );
  const dec = (/\.(\d+)/.exec(res.answer)?.[1] ?? '').length;
  const notes = res.values.map(
    (v) => cands.find((c) => fmt(c[0], dec) === fmt(v, dec))?.[1] ?? o.fallbackNote,
  ) as Notes;
  return {
    answer: res.answer + suffix,
    distractors: res.distractors.map((s) => s + suffix) as Distractors,
    notes,
  };
}

/** Opzioni testuali: candidati (testo, spiegazione) poi `fallbacks`. */
function txtOpts(
  answer: string,
  cands: [string, string][],
  fallbacks: string[],
  r: Rng,
  fallbackNote: string,
): Opts {
  const distractors = pickDistractors(
    answer,
    cands.map((c) => c[0]),
    fallbacks,
    r,
  );
  const notes = distractors.map((t) => cands.find((c) => c[0] === t)?.[1] ?? fallbackNote) as Notes;
  return { distractors, notes };
}

function build(
  d: Difficulty,
  stem: string,
  answer: string,
  o: Opts,
  explanation: string,
): QuestionData {
  return {
    difficulty: d,
    stem,
    answer,
    distractors: o.distractors,
    notes: o.notes,
    explanation,
    sourceRef: SOURCE,
  };
}

/** Sceglie il primo elemento (in ordine casuale) che soddisfa `good`, altrimenti il primo. */
function pickWhere<T>(xs: readonly T[], good: (x: T) => boolean, r: Rng): T {
  const sh = r.shuffle(xs);
  return sh.find(good) ?? sh[0]!;
}

const pctText = (x: number, dec: number) => `${fmt(x * 100, dec)}%`;
const msText = (x: number, dec = 2) => `${fmt(x, dec)} ms`;

// ---------------------------------------------------------------------------------------------
// sched2.mlfq
// ---------------------------------------------------------------------------------------------

interface MlfqScenario {
  levels: MlfqLevel[];
  jobs: MlfqJob[];
  boost?: number;
  base: MlfqResult;
  noBoost: MlfqResult | null;
  sliceAsAllot: MlfqResult;
  noPreempt: MlfqResult;
}

function mlfqScenario(r: Rng, d: Difficulty): MlfqScenario {
  let last: MlfqScenario | undefined;
  for (let attempt = 0; attempt < 40; attempt++) {
    const s0 = r.pick([1, 2]);
    const a0 = s0 * r.int(1, 3);
    const s1 = s0 * 2;
    const a1 = s1 * r.int(1, 3);
    const levels: MlfqLevel[] = [
      { allotment: a0, slice: s0 },
      { allotment: a1, slice: s1 },
      { allotment: Infinity, slice: Infinity },
    ];
    const n = d === 1 ? 2 : d === 2 ? 3 : r.int(3, 4);
    const maxBurst = d === 1 ? a0 + a1 + 5 : a0 + a1 + 9;
    let arr = 0;
    const jobs: MlfqJob[] = [];
    for (let i = 0; i < n; i++) {
      if (i > 0 && d > 1) arr += r.int(0, d === 2 ? 4 : 5);
      jobs.push({ id: IDS[i]!, arrival: arr, burst: r.int(2, maxBurst) });
    }
    // Almeno un job abbastanza lungo da raggiungere Q2.
    const k = r.int(0, n - 1);
    jobs[k]!.burst = Math.max(jobs[k]!.burst, a0 + a1 + r.int(2, 6));
    const boost = d === 3 ? r.int(6, 14) : undefined;
    const base = simulateMlfq(jobs, { levels, boost });
    const noBoost = boost ? simulateMlfq(jobs, { levels }) : null;
    const sliceAsAllot = simulateMlfq(jobs, {
      levels: levels.map((l) => ({
        ...l,
        allotment: Number.isFinite(l.allotment) ? l.slice : Infinity,
      })),
      boost,
    });
    const noPreempt = simulateMlfq(jobs, { levels, boost, preempt: false });
    last = { levels, jobs, boost, base, noBoost, sliceAsAllot, noPreempt };
    if (d < 3) break;
    const differs = jobs.some((j) => base.completion[j.id] !== noBoost!.completion[j.id]);
    if (base.boosts.length > 0 && differs) break;
  }
  return last!;
}

function mlfqStem(sc: MlfqScenario, question: string): string {
  const q = sc.levels
    .map((l, i) =>
      Number.isFinite(l.allotment)
        ? `Q${i}: time slice ${l.slice} ms, allotment ${l.allotment} ms`
        : `Q${i}: FIFO (nessun limite di allotment)`,
    )
    .join('; ');
  const boost = sc.boost
    ? ` Ogni ${sc.boost} ms (t = ${sc.boost}, ${2 * sc.boost}, …) scatta il priority boost: tutti i job presenti tornano in Q0 in ordine alfabetico, con allotment e slice azzerati.`
    : ' Non c’è priority boost.';
  const table = mdTable(
    ['Job', 'Arrivo (ms)', 'CPU richiesta (ms)'],
    sc.jobs.map((j) => [j.id, j.arrival, j.burst]),
  );
  return (
    `Uno scheduler MLFQ ha tre code, da Q0 (priorità massima) a Q2. ${q}.${boost}\n\n` +
    `Convenzioni: l’allotment è cumulativo; i nuovi job entrano in coda a Q0; nella stessa coda si applica RR nell’ordine di arrivo (a parità di istante vale l’ordine della tabella); ` +
    `un nuovo job che arriva nello stesso istante in cui scade lo slice di un altro passa davanti; un job prelazionato resta in testa alla sua coda e, quando riprende, ha di nuovo lo slice intero. ` +
    `I job sono solo CPU-bound e i cambi di contesto sono istantanei.\n\n${table}\n\n${question}`
  );
}

function mlfqExplanation(sc: MlfqScenario, extra: string): string {
  const rows = sc.base.segments.map((s) => [`${s.start}–${s.end}`, s.job, `Q${s.level}`]);
  const ev = [
    ...sc.base.demotions.map((e) => ({ t: e.t, s: `${e.job}: Q${e.from} → Q${e.to}` })),
    ...sc.base.boosts.map((t) => ({ t, s: 'priority boost' })),
  ]
    .sort((a, b) => a.t - b.t)
    .map((e) => `t = ${e.t}: ${e.s}`)
    .join('; ');
  return (
    `${extra}\n\nTraccia dell’esecuzione:\n\n${mdTable(['Intervallo (ms)', 'Job', 'Coda'], rows)}\n\n` +
    (ev ? `Eventi: ${ev}.` : 'Nessuna retrocessione.')
  );
}

const mlfq: Generator = (r, d) => {
  const sc = mlfqScenario(r, d);
  const { base, jobs } = sc;
  const reachQ2 = jobs.filter((j) => base.demotions.some((e) => e.job === j.id && e.to === 2));
  const kinds =
    d === 1
      ? ['completion', 'demotion']
      : d === 2
        ? ['completion', 'demotion', 'running']
        : ['completion', 'running', 'level', 'demotion'];
  let kind = r.pick(kinds);
  if (kind === 'demotion' && reachQ2.length === 0) kind = 'completion';

  const variants: [MlfqResult | null, string][] = [
    [
      sc.noBoost,
      'Ignora il priority boost: a ogni multiplo di S i job tornano in Q0 e i tempi cambiano.',
    ],
    [sc.sliceAsAllot, 'Scambia lo slice con l’allotment: il job viene retrocesso troppo presto.'],
    [
      sc.noPreempt,
      'Non applica la prelazione: un nuovo job in Q0 passa subito davanti a chi sta in una coda inferiore.',
    ],
  ];

  if (kind === 'completion' || kind === 'demotion') {
    const pool = kind === 'completion' ? jobs : reachQ2;
    const val = (res: MlfqResult, id: string) =>
      kind === 'completion'
        ? res.completion[id]!
        : (res.demotions.find((e) => e.job === id && e.to === 2)?.t ?? NaN);
    const x = pickWhere(
      pool,
      (j) => variants.some(([v]) => v && val(v, j.id) !== val(base, j.id)),
      r,
    );
    const answer = val(base, x.id);
    const cands: [number, string][] = [];
    for (const [v, why] of variants) if (v) cands.push([val(v, x.id), why]);
    if (kind === 'completion' && x.arrival > 0)
      cands.push([
        answer - x.arrival,
        'È il tempo di permanenza (fine − arrivo), non l’istante di fine.',
      ]);
    const o = numOpts(answer, cands, r, {
      unit: 'ms',
      decimals: 0,
      step: 1,
      fallbackNote:
        'Non rispecchia l’ordine effettivo di prelazione, consumo dell’allotment e boost dell’MLFQ.',
    });
    const q =
      kind === 'completion'
        ? `A quale istante (in ms, misurato dall’istante 0) termina il job ${x.id}?`
        : `A quale istante (in ms, misurato dall’istante 0) il job ${x.id} viene retrocesso in Q2?`;
    const ex =
      kind === 'completion'
        ? `Il job ${x.id} termina a t = ${answer} ms.`
        : `Il job ${x.id} esaurisce l’allotment di Q1 e passa in Q2 a t = ${answer} ms.`;
    return build(d, mlfqStem(sc, q), `${answer} ms`, o, mlfqExplanation(sc, ex));
  }

  const end = Math.max(...Object.values(base.completion));
  if (kind === 'running') {
    const times = Array.from({ length: end }, (_, t) => t).filter(
      (t) => base.runningAt(t) !== null,
    );
    // Job in esecuzione e coda in cui si trova: «Job A, in Q1».
    const lab = (res: MlfqResult, tt: number) => {
      const j = res.runningAt(tt);
      return j === null ? 'Nessun job: la CPU è inattiva' : `Job ${j}, in Q${res.levelAt(j, tt)}`;
    };
    const t = pickWhere(
      times,
      (tt) => variants.some(([v]) => v && v.runningAt(tt) !== base.runningAt(tt)),
      r,
    );
    const answer = lab(base, t);
    const cands: [string, string][] = [];
    for (const [v, why] of variants) if (v) cands.push([lab(v, t), why]);
    for (const j of jobs) {
      const l = base.levelAt(j.id, t);
      if (l !== null)
        cands.push([
          `Job ${j.id}, in Q${l}`,
          'La coda è giusta, ma in questo intervallo tocca a un altro job.',
        ]);
    }
    const fallbacks = jobs.flatMap((j) => [0, 1, 2].map((l) => `Job ${j.id}, in Q${l}`));
    const o = txtOpts(
      answer,
      cands,
      fallbacks,
      r,
      'In questo intervallo il job non è in quella coda oppure ha priorità un altro job.',
    );
    const q = `Quale job sta eseguendo nell’intervallo di tempo [${t}, ${t + 1}) ms, e in quale coda si trova?`;
    return build(
      d,
      mlfqStem(sc, q),
      answer,
      o,
      mlfqExplanation(sc, `In [${t}, ${t + 1}) ms esegue ${answer}.`),
    );
  }

  // kind === 'level'
  const x = r.pick(jobs);
  const lt = (res: MlfqResult, tt: number) => {
    const l = res.levelAt(x.id, tt);
    return l === null ? `Il job ${x.id} ha già terminato` : `Q${l}`;
  };
  const times = Array.from({ length: end }, (_, t) => t).filter(
    (t) => base.levelAt(x.id, t) !== null,
  );
  const t = pickWhere(times, (tt) => variants.some(([v]) => v && lt(v, tt) !== lt(base, tt)), r);
  const answer = lt(base, t);
  const cands: [string, string][] = [];
  for (const [v, why] of variants) if (v) cands.push([lt(v, t), why]);
  const o = txtOpts(
    answer,
    cands,
    ['Q0', 'Q1', 'Q2', `Il job ${x.id} ha già terminato`, `Il job ${x.id} non è ancora arrivato`],
    r,
    'Dopo gli eventuali spostamenti a inizio intervallo, il job non si trova in quella coda.',
  );
  const q = `In quale coda si trova il job ${x.id} nell’intervallo di tempo [${t}, ${t + 1}) ms (dopo gli eventuali spostamenti avvenuti a t = ${t})?`;
  return build(
    d,
    mlfqStem(sc, q),
    answer,
    o,
    mlfqExplanation(sc, `Nell’intervallo [${t}, ${t + 1}) ms il job ${x.id} è in ${answer}.`),
  );
};

// ---------------------------------------------------------------------------------------------
// sched2.decay
// ---------------------------------------------------------------------------------------------

const DECAY_RULES =
  'In uno scheduler di tipo FreeBSD la priorità di ogni processo è P = base + cpu_usage/2, con valore numerico più basso = priorità più alta. ' +
  'Ogni tick di CPU usato aumenta cpu_usage di 1; al termine di ogni secondo cpu_usage viene dimezzato e P viene ricalcolata subito dopo.';

const decay: Generator = (r, d) => {
  const kind = d === 1 ? 'num' : r.pick(['num', 'who']);
  if (kind === 'num') {
    const k = d === 1 ? r.int(1, 2) : d === 2 ? 1 : r.int(2, 3);
    let base = 0;
    let u0 = 0;
    let ran: number[] = [];
    let tr = decayTrace(0, 0, []);
    for (let i = 0; i < 30; i++) {
      base = r.int(100, 150);
      const m = 2 ** (k + 1);
      u0 = m * r.int(1, Math.floor(80 / m));
      ran = Array.from({ length: k }, () => (d === 1 ? 0 : r.int(0, 10)));
      tr = decayTrace(base, u0, ran);
      if (Number.isInteger(tr.priority[k]!)) break;
    }
    const answer = tr.priority[k]!;
    const cands: [number, string][] = [
      [
        decayTrace(base, u0, ran, { halve: false }).priority[k]!,
        'Non dimezza cpu_usage a fine secondo.',
      ],
      [
        decayTrace(base, u0, ran, { divisor: 1 }).priority[k]!,
        'Usa P = base + cpu_usage, dimenticando il fattore 1/2.',
      ],
      [tr.priority[k - 1]!, 'Si ferma un secondo prima: manca l’ultimo dimezzamento.'],
    ];
    if (ran.some((x) => x > 0))
      cands.push([
        decayTrace(
          base,
          u0,
          ran.map(() => 0),
        ).priority[k]!,
        'Ignora i tick di CPU usati nei secondi indicati.',
      ]);
    const o = numOpts(answer, cands, r, {
      step: 0.5,
      fallbackNote:
        'Non applica correttamente cpu_usage ← (cpu_usage + tick)/2 e P = base + cpu_usage/2.',
    });
    const usage = ran.every((x) => x === 0)
      ? `Il processo resta inattivo per ${k} ${k === 1 ? 'secondo' : 'secondi'}.`
      : `Tick di CPU usati nei secondi successivi: ${ran.map((x, i) => `secondo ${i + 1}: ${x}`).join(', ')}.`;
    const stem =
      `${DECAY_RULES}\n\nUn processo ha base = ${base} e cpu_usage = ${u0} all’istante iniziale. ${usage}\n\n` +
      `Quanto vale P subito dopo il dimezzamento al termine del secondo ${k}?`;
    const rows = tr.usage.map((u, i) => [
      i,
      fmt(u, decimalsFor([u], 2)),
      fmt(tr.priority[i]!, decimalsFor([tr.priority[i]!], 2)),
    ]);
    const ex =
      `Per ogni secondo: cpu_usage ← (cpu_usage + tick usati)/2, poi P = base + cpu_usage/2.\n\n` +
      mdTable(['Dopo il secondo', 'cpu_usage', 'P'], rows) +
      `\n\nRisposta: P = ${o.answer}.`;
    return build(d, stem, o.answer, o, ex);
  }

  // 'who': 4 processi, `secs` secondi di storia
  const secs = d === 2 ? 1 : 2;
  const n = 4;
  let procs: { base: number; u0: number; ran: number[]; p: number }[] = [];
  for (let i = 0; i < 40; i++) {
    procs = Array.from({ length: n }, () => {
      const base = r.int(100, 130);
      const u0 = 4 * r.int(0, 12);
      const ran = Array.from({ length: secs }, () => r.int(0, 12));
      const p = decayTrace(base, u0, ran).priority[secs]!;
      return { base, u0, ran, p };
    });
    const ps = procs.map((p) => p.p);
    const best = Math.min(...ps);
    if (ps.filter((p) => p === best).length === 1) break;
  }
  const ps = procs.map((p) => p.p);
  const w = bestPriority(ps);
  const label = (i: number) => `Processo ${IDS[i]}`;
  const header = [
    'Processo',
    'base',
    'cpu_usage iniziale',
    ...Array.from({ length: secs }, (_, i) => `tick usati nel secondo ${i + 1}`),
  ];
  const table = mdTable(
    header,
    procs.map((p, i) => [IDS[i]!, p.base, p.u0, ...p.ran]),
  );
  const stem = `${DECAY_RULES}\n\n${table}\n\nSubito dopo il dimezzamento al termine del secondo ${secs}, quale processo viene scelto per primo dallo scheduler? (A parità di P vince il primo in ordine alfabetico.)`;
  const answer = label(w);
  const cands: [string, string][] = [
    ...r.shuffle(
      procs.map((p, i): [string, string] => [
        label(i),
        `P(${IDS[i]}) = ${fmt(p.p, decimalsFor([p.p], 2))}: non è il valore minimo.`,
      ]),
    ),
    [
      'Quello che ha usato meno CPU, qualunque sia la sua base',
      'La CPU usata conta solo dimezzata e sommata alla base: decide il minimo di P.',
    ],
  ];
  const o = txtOpts(answer, cands, [], r, 'Non ha il valore minimo di P = base + cpu_usage/2.');
  const rows = procs.map((p, i) => {
    const t = decayTrace(p.base, p.u0, p.ran);
    return [
      IDS[i]!,
      t.usage.map((u) => fmt(u, decimalsFor([u], 2))).join(' → '),
      fmt(p.p, decimalsFor([p.p], 2)),
    ];
  });
  const ex =
    `Si calcola P = base + cpu_usage/2 con cpu_usage ← (cpu_usage + tick usati)/2 a ogni secondo; vince il valore minimo.\n\n` +
    mdTable(['Processo', 'cpu_usage nel tempo', 'P finale'], rows) +
    `\n\nRisposta: ${answer}.`;
  return build(d, stem, answer, o, ex);
};

// ---------------------------------------------------------------------------------------------
// sched2.lottery
// ---------------------------------------------------------------------------------------------

function ticketList(r: Rng, n: number, max = 6): number[] {
  return Array.from({ length: n }, () => 10 * r.int(1, max));
}

function winsText(wins: number[]): string {
  return wins.map((w, i) => `${IDS[i]} = ${w}`).join(', ');
}

function drawsScenario(r: Rng, tickets: number[], count: number): number[] {
  const total = tickets.reduce((a, b) => a + b, 0);
  const rg = lotteryRanges(tickets);
  const draws = Array.from({ length: count }, () => r.int(1, total));
  // Due estrazioni sui bordi degli intervalli per rendere sensibili gli errori di off-by-one.
  const b = r.int(0, tickets.length - 2);
  draws[0] = rg[b]!.to;
  draws[1] = rg[b + 1]!.from;
  return r.shuffle(draws);
}

const lottery: Generator = (r, d) => {
  const kinds =
    d === 1
      ? ['prob', 'unfair']
      : d === 2
        ? ['prob', 'expected', 'draws', 'currency', 'newcomer']
        : ['draws', 'currency2', 'unfair2', 'newcomer'];
  const kind = r.pick(kinds);

  if (kind === 'prob' || kind === 'newcomer' || kind === 'expected') {
    const n = d === 1 ? r.int(2, 3) : r.int(3, 4);
    const t = ticketList(r, n);
    const total = t.reduce((a, b) => a + b, 0);
    const x = r.int(0, n - 1);
    const lines = t.map((v, i) => `${IDS[i]} ${v}`).join(', ');
    if (kind === 'prob') {
      const p = lotteryProbabilities(t)[x]!;
      const dec = decimalsFor([p * 100], 1);
      const cands: [number, string][] = [
        [
          100 / n,
          'Assume che tutti i processi abbiano la stessa probabilità, ignorando i biglietti.',
        ],
        [
          (100 * t[x]!) / (total - t[x]!),
          'Divide per i biglietti degli altri processi invece che per il totale.',
        ],
        [100 - p * 100, 'È la probabilità che il processo NON vinca.'],
        [
          t[x]!,
          'Usa il numero di biglietti come se fosse già una percentuale, senza normalizzare per il totale.',
        ],
      ];
      const o = numOpts(p * 100, cands, r, {
        unit: '%',
        decimals: dec,
        fallbackNote: 'Non corrisponde al rapporto biglietti del processo / biglietti totali.',
      });
      const stem = `Un sistema usa lottery scheduling. Biglietti dei processi: ${lines}. Qual è la probabilità che ${IDS[x]} vinca la prossima estrazione?`;
      const ex = `P(${IDS[x]}) = ${t[x]} / ${t.join(' + ')} = ${t[x]}/${total} = ${pctText(p, dec)}.`;
      return build(d, stem, o.answer, o, ex);
    }
    if (kind === 'expected') {
      const quanta = r.pick([20, 40, 50, 100, 200]);
      const e = expectedQuanta(t, x, quanta);
      const dec = decimalsFor([e], 1);
      const p = t[x]! / total;
      const cands: [number, string][] = [
        [quanta / n, 'Divide i quanti in parti uguali, ignorando i biglietti.'],
        [
          (quanta * t[x]!) / (total - t[x]!),
          'Normalizza con i biglietti degli altri processi invece che con il totale.',
        ],
        [quanta - e, 'È la quota attesa degli altri processi, non del processo indicato.'],
        [t[x]!, 'Usa direttamente il numero di biglietti come numero di quanti.'],
      ];
      const o = numOpts(e, cands, r, {
        unit: 'quanti',
        decimals: dec,
        fallbackNote: 'Non corrisponde a quanti · (biglietti del processo / biglietti totali).',
      });
      const stem = `Un sistema usa lottery scheduling. Biglietti dei processi: ${lines}. Su ${quanta} quanti di CPU, quanti ne riceve in media ${IDS[x]}?`;
      const ex = `Quota = ${t[x]}/${total} = ${fmt(p, 4)}; quanti attesi = ${quanta} · ${t[x]}/${total} = ${fmt(e, dec)}.`;
      return build(d, stem, o.answer, o, ex);
    }
    // newcomer: arriva un nuovo processo
    const nt = 10 * r.int(1, 8);
    const before = t[x]! / total;
    const after = lotteryProbabilities([...t, nt])[x]!;
    const dec = decimalsFor([after * 100], 1);
    const cands: [number, string][] = [
      [before * 100, 'Non aggiorna il totale dei biglietti: la quota di A non cambia.'],
      [
        (t[x]! / nt) * 100,
        'Divide per i biglietti del nuovo processo invece che per il nuovo totale.',
      ],
      [
        (100 * t[x]!) / (total + nt - t[x]!),
        'Divide per i biglietti degli altri processi invece che per il totale.',
      ],
      [100 / (n + 1), 'Assume quote uguali per tutti i processi.'],
    ];
    const o = numOpts(after * 100, cands, r, {
      unit: '%',
      decimals: dec,
      fallbackNote: 'Non corrisponde a biglietti del processo / nuovo totale dopo l’ingresso.',
    });
    const stem = `Un sistema usa lottery scheduling. Biglietti dei processi: ${lines}. Entra un nuovo processo con ${nt} biglietti. Qual è ora la quota attesa di CPU di ${IDS[x]}?`;
    const ex = `Nuovo totale = ${total} + ${nt} = ${total + nt}; quota = ${t[x]}/${total + nt} = ${pctText(after, dec)} (prima: ${pctText(before, 1)}).`;
    return build(d, stem, o.answer, o, ex);
  }

  if (kind === 'draws') {
    const n = d === 2 ? 3 : r.int(3, 4);
    const t = ticketList(r, n, 5);
    const draws = drawsScenario(r, t, d === 2 ? 5 : 8);
    const wins = lotteryWins(t, draws);
    const total = t.reduce((a, b) => a + b, 0);
    const rev = lotteryWins([...t].reverse(), draws).reverse();
    const shifted = lotteryWins(
      t,
      draws.map((v) => Math.max(1, v - 1)),
    );
    const answer = winsText(wins);
    const cands: [string, string][] = [
      [winsText(rev), 'Assegna gli intervalli di biglietti in ordine inverso.'],
      [
        winsText(shifted),
        'Sbaglia sui bordi degli intervalli (estremi inclusi: l’ultimo biglietto di A è il suo ultimo numero).',
      ],
    ];
    const fb: string[] = [];
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++)
        if (i !== j && wins[i]! > 0) {
          const w = [...wins];
          w[i]!--;
          w[j]!++;
          fb.push(winsText(w));
        }
    const o = txtOpts(
      answer,
      cands,
      fb,
      r,
      'Non assegna tutte le estrazioni agli intervalli contigui [1..totale] nell’ordine dato.',
    );
    const rg = lotteryRanges(t);
    const stem =
      `Un sistema usa lottery scheduling con biglietti numerati da 1 a ${total}, assegnati in ordine alfabetico: ${t.map((v, i) => `${IDS[i]} ${v}`).join(', ')}. ` +
      `Il generatore estrae in sequenza i numeri ${draws.join(', ')}. Quanti quanti di CPU riceve ciascun processo?`;
    const ex =
      mdTable(
        ['Processo', 'Intervallo'],
        rg.map((x, i) => [IDS[i]!, `[${x.from}, ${x.to}]`]),
      ) +
      `\n\n` +
      mdTable(
        ['Estrazione', 'Vincitore'],
        draws.map((v) => [v, IDS[lotteryWins(t, [v]).indexOf(1)]!]),
      ) +
      `\n\nRisultato: ${answer}.`;
    return build(d, stem, answer, o, ex);
  }

  if (kind === 'currency') {
    const G = r.pick([100, 200, 400, 500]);
    const sk = r.pick([4, 5, 10]);
    const u = r.pick([10, 50, 100]);
    // k_i interi positivi con somma sk
    const n = r.int(2, 3);
    const ks = Array.from({ length: n }, () => 1);
    for (let i = n; i < sk; i++) ks[r.int(0, n - 1)]!++;
    const local = ks.map((k) => k * u);
    const g = currencyToGlobal(G, local);
    const x = r.int(0, n - 1);
    const L = local.reduce((a, b) => a + b, 0);
    const cands: [number, string][] = [
      [local[x]!, 'Confonde i biglietti locali con quelli globali: serve la conversione.'],
      [G / n, 'Divide il budget in parti uguali tra i processi.'],
      [
        (G * local[x]!) / (L - local[x]!),
        'Divide per i biglietti locali degli altri processi invece che per il totale.',
      ],
      [G - g[x]!, 'È la quota degli altri processi, non del processo indicato.'],
    ];
    const o = numOpts(g[x]!, cands, r, {
      unit: 'biglietti globali',
      fallbackNote: 'Non corrisponde a globali · (locali del processo / locali totali).',
    });
    const stem =
      `Un utente dispone di ${G} biglietti globali e li distribuisce ai suoi processi in valuta locale: ${local.map((v, i) => `${IDS[i]} ${v}`).join(', ')}. ` +
      `Quanti biglietti globali ha il processo ${IDS[x]}?`;
    const ex = `Globali = ${G} · ${local[x]}/${L} = ${fmt(g[x]!, decimalsFor([g[x]!], 2))}.`;
    return build(d, stem, o.answer, o, ex);
  }

  if (kind === 'currency2') {
    const G1 = r.pick([100, 200, 300]);
    const G2 = r.pick([100, 200, 300, 400]);
    const l1 = [r.int(1, 4) * 50, r.int(1, 4) * 50];
    const l2 = [r.int(1, 4) * 100];
    const g1 = currencyToGlobal(G1, l1);
    const total = G1 + G2;
    const share = g1[0]! / total;
    const dec = decimalsFor([share * 100], 1);
    const L1 = l1[0]! + l1[1]!;
    const cands: [number, string][] = [
      [
        (l1[0]! / L1) * 100,
        'È la quota dentro il budget dell’utente 1: manca il peso dell’utente 1 sul totale del sistema.',
      ],
      [(G1 / total) * 100, 'È la quota dell’intero utente 1, non del solo processo A1.'],
      [
        (l1[0]! / (L1 + l2[0]!)) * 100,
        'Mescola biglietti locali di utenti diversi, che hanno valute differenti.',
      ],
      [
        (g1[0]! / G1) * 100,
        'Divide per il budget del solo utente 1 invece che per il totale del sistema.',
      ],
    ];
    const o = numOpts(share * 100, cands, r, {
      unit: '%',
      decimals: dec,
      fallbackNote:
        'Non converte prima i biglietti locali in globali rispetto al totale di sistema.',
    });
    const stem =
      `Un sistema usa lottery scheduling con valute di biglietti. L’utente 1 ha ${G1} biglietti globali e li assegna ai suoi processi A1 e A2 in valuta locale: A1 ${l1[0]}, A2 ${l1[1]}. ` +
      `L’utente 2 ha ${G2} biglietti globali e un solo processo B1 con ${l2[0]} biglietti locali. Quale quota attesa di CPU ha A1?`;
    const ex = `Globali di A1 = ${G1} · ${l1[0]}/${L1} = ${fmt(g1[0]!, 2)}; totale globale = ${G1} + ${G2} = ${total}; quota = ${fmt(g1[0]!, 2)}/${total} = ${pctText(share, dec)}.`;
    return build(d, stem, o.answer, o, ex);
  }

  // unfair / unfair2
  let ca: number;
  let cb: number;
  let stem: string;
  let ex: string;
  if (kind === 'unfair') {
    const N = r.pick([10, 12, 16, 20]);
    ca = r.int(1, N - 1);
    cb = N - ca;
    stem = `Due processi A e B hanno lo stesso numero di biglietti. In un intervallo di ${N} quanti di CPU, A ne riceve ${ca} e B ${cb}. Quanto vale la metrica di unfairness U = min(C_A, C_B) / max(C_A, C_B)?`;
    ex = `U = ${Math.min(ca, cb)}/${Math.max(ca, cb)}.`;
  } else {
    const T = 10 * r.int(2, 6);
    const draws = drawsScenario(r, [T, T], r.pick([8, 10, 12]));
    const w = lotteryWins([T, T], draws);
    ca = w[0]!;
    cb = w[1]!;
    stem =
      `Due processi A e B hanno ${T} biglietti ciascuno (A: da 1 a ${T}, B: da ${T + 1} a ${2 * T}). Il generatore estrae in sequenza ${draws.join(', ')}. ` +
      `Quanto vale l’unfairness U = min(C_A, C_B) / max(C_A, C_B), dove C è il numero di quanti ricevuti?`;
    ex = `Estrazioni ≤ ${T} → A: C_A = ${ca}; le altre → B: C_B = ${cb}. U = ${Math.min(ca, cb)}/${Math.max(ca, cb)}.`;
  }
  const u = unfairness(ca, cb);
  const tot = ca + cb;
  const cands: [number, string][] = [
    [
      ca === cb ? 0 : Math.max(ca, cb) / Math.min(ca, cb),
      'Rapporto capovolto: U deve stare in [0, 1], quindi min/max.',
    ],
    [1 - u, 'È 1 − U (sbilanciamento), non la metrica di fairness.'],
    [Math.abs(ca - cb) / tot, 'È la differenza normalizzata sui quanti totali, non min/max.'],
    [
      Math.min(ca, cb) / tot,
      'Divide il minimo per il totale dei quanti invece che per il massimo.',
    ],
  ].filter((c): c is [number, string] => Number.isFinite(c[0]));
  const o = numOpts(u, cands, r, {
    decimals: 2,
    step: 0.05,
    fallbackNote: 'Non applica U = min(C_A, C_B) / max(C_A, C_B).',
  });
  return build(d, stem, o.answer, o, `${ex} U = ${fmt(u, 2)}.`);
};

// ---------------------------------------------------------------------------------------------
// sched2.stride
// ---------------------------------------------------------------------------------------------

const STRIDE_TICKETS: Record<number, number[]> = {
  100: [5, 10, 20, 25, 50, 100],
  1000: [10, 20, 25, 40, 50, 100, 125, 200, 250, 500],
  10000: [20, 25, 40, 50, 100, 125, 200, 250, 500, 1000],
};

function seqText(seq: string[]): string {
  return seq.join(' → ');
}

function seqFallbacks(seq: string[], ids: string[]): string[] {
  const out: string[] = [];
  for (let i = 0; i + 1 < seq.length; i++) {
    const s = [...seq];
    [s[i], s[i + 1]] = [s[i + 1]!, s[i]!];
    out.push(seqText(s));
  }
  for (let i = 0; i < seq.length; i++)
    for (const id of ids) {
      const s = [...seq];
      s[i] = id;
      out.push(seqText(s));
    }
  return out;
}

const stride: Generator = (r, d) => {
  const W = r.pick([100, 1000, 10000]);
  const kind =
    d === 1 ? 'stride' : d === 2 ? r.pick(['seq', 'newcomer']) : r.pick(['seq', 'newcomer3']);
  const n = d === 3 ? r.int(3, 4) : d === 2 ? 3 : 2;
  const pool = r.shuffle(STRIDE_TICKETS[W]!);
  const tickets = pool.slice(0, n);
  const procs: StrideProc[] = tickets.map((t, i) => ({ id: IDS[i]!, tickets: t }));
  const desc = `${procs.map((p) => `${p.id} ${p.tickets} biglietti`).join(', ')}`;
  const total = tickets.reduce((a, b) => a + b, 0);

  if (kind === 'stride') {
    const x = r.int(0, n - 1);
    const s = strideOf(W, tickets[x]!);
    const other = tickets[(x + 1) % n]!;
    const cands: [number, string][] = [
      [
        Math.round(W / total),
        'Divide W per il totale dei biglietti invece che per i biglietti del processo.',
      ],
      [
        tickets[x]!,
        'Stride = biglietti: ignora la costante W e il fatto che lo stride è inversamente proporzionale ai biglietti.',
      ],
      [strideOf(W, other), 'È lo stride di un altro processo.'],
      [
        Math.round((W * tickets[x]!) / total),
        'Moltiplica per la quota di biglietti: lo stride deve diminuire all’aumentare dei biglietti.',
      ],
    ];
    const o = numOpts(s, cands, r, {
      decimals: 0,
      step: Math.max(1, Math.round(s / 10)),
      fallbackNote: 'Non applica stride = W / biglietti.',
    });
    const stem = `Un sistema usa stride scheduling con W = ${W}. Processi: ${desc}. Quanto vale lo stride del processo ${IDS[x]}?`;
    const ex = `stride = W / biglietti = ${W} / ${tickets[x]} = ${s}.`;
    return build(d, stem, o.answer, o, ex);
  }

  if (kind === 'seq') {
    const k = d === 2 ? 5 : r.int(7, 8);
    const tie = 'a parità di pass vince il processo elencato per primo';
    const run = strideRun(procs, k, { W });
    const seq = run.map((s) => s.winner);
    const last = strideRun(procs, k, { W, tie: 'last' }).map((s) => s.winner);
    const inv = strideRun(procs, k, { W, advance: 'tickets' }).map((s) => s.winner);
    const answer = seqText(seq);
    const cands: [string, string][] = [
      [seqText(last), 'Applica lo spareggio inverso (vince l’ultimo in elenco).'],
      [
        seqText(inv),
        'Somma i biglietti al pass invece dello stride: i processi con più biglietti andrebbero meno spesso.',
      ],
    ];
    const o = txtOpts(
      answer,
      cands,
      seqFallbacks(
        seq,
        procs.map((p) => p.id),
      ),
      r,
      'Non segue a ogni tick la scelta del pass minimo con incremento pass += stride.',
    );
    const stem =
      `Un sistema usa stride scheduling con W = ${W}. Processi: ${desc}. Tutti partono con pass = 0; ad ogni tick va in esecuzione il processo con pass minimo (${tie}) e il suo pass aumenta del proprio stride. ` +
      `Qual è la sequenza dei vincitori nei primi ${k} tick?`;
    const rows = run.map((s, i) => [i + 1, s.winner, ...procs.map((p) => fmt(s.passes[p.id]!, 0))]);
    const ex =
      `stride = ${procs.map((p) => `${p.id}: ${W}/${p.tickets} = ${strideOf(W, p.tickets)}`).join('; ')}.\n\n` +
      mdTable(['Tick', 'Vincitore', ...procs.map((p) => `pass ${p.id}`)], rows);
    return build(d, stem, answer, o, ex);
  }

  // newcomer / newcomer3: pass di un nuovo processo
  const nt = r.pick(STRIDE_TICKETS[W]!);
  let passes: number[];
  let lead: string;
  let exLead: string;
  if (kind === 'newcomer') {
    const s = tickets.map((t) => strideOf(W, t));
    passes = s.map((v) => v * r.int(1, 6));
    lead = `Nel sistema ci sono ${procs.map((p, i) => `${p.id} (pass = ${fmt(passes[i]!, 0)})`).join(', ')}.`;
    exLead = '';
  } else {
    const k = r.int(4, 7);
    const run = strideRun(procs, k, { W });
    passes = procs.map((p) => run[k - 1]!.passes[p.id]!);
    lead = `Processi: ${desc}, tutti con pass iniziale 0; a parità di pass vince il primo in elenco. Dopo ${k} tick di scheduling`;
    exLead = `Dopo ${k} tick i pass sono ${procs.map((p, i) => `${p.id} = ${fmt(passes[i]!, 0)}`).join(', ')}. `;
  }
  const np = newcomerPass(passes);
  const nid = IDS[n]!;
  const cands: [number, string][] = [
    [
      0,
      'Pass = 0: il nuovo processo avrebbe il pass minimo e monopolizzerebbe la CPU finché non recupera il ritardo.',
    ],
    [
      Math.max(...passes),
      'Usa il pass massimo: il nuovo processo resterebbe troppo a lungo senza CPU.',
    ],
    [
      Math.round(passes.reduce((a, b) => a + b, 0) / passes.length),
      'Usa la media dei pass invece del minimo.',
    ],
    [strideOf(W, nt), 'Usa lo stride del nuovo processo come pass iniziale.'],
  ];
  const o = numOpts(np, cands, r, {
    decimals: 0,
    step: Math.max(1, Math.round(np / 10) || 5),
    fallbackNote: 'Il nuovo processo deve partire dal pass minimo dei processi già presenti.',
  });
  const stem =
    kind === 'newcomer'
      ? `Un sistema usa stride scheduling con W = ${W}. ${lead} Entra un nuovo processo ${nid} con ${nt} biglietti. Quale pass iniziale gli assegna lo scheduler per evitare che monopolizzi la CPU?`
      : `Un sistema usa stride scheduling con W = ${W}. ${lead}, entra un nuovo processo ${nid} con ${nt} biglietti. Quale pass iniziale gli assegna lo scheduler per evitare che monopolizzi la CPU?`;
  const ex = `${exLead}Il nuovo processo parte dal pass minimo dei processi presenti: pass(${nid}) = min(${passes.map((p) => fmt(p, 0)).join(', ')}) = ${fmt(np, 0)}.`;
  return build(d, stem, o.answer, o, ex);
};

// ---------------------------------------------------------------------------------------------
// sched2.cfs
// ---------------------------------------------------------------------------------------------

const NICE_POOL = [-10, -5, -3, -1, 1, 3, 5, 7, 10, 15];

const cfs: Generator = (r, d) => {
  const kind =
    d === 1
      ? r.pick(['dv', 'slice'])
      : d === 2
        ? r.pick(['ratio', 'slice', 'share', 'wake'])
        : r.pick(['seq', 'wake', 'share3']);

  if (kind === 'dv') {
    const nice = r.pick(NICE_POOL);
    const w = niceWeight(nice);
    const dt = r.int(2, 12);
    const v = deltaVruntime(dt, w);
    const cands: [number, string][] = [
      [(dt * w) / 1024, 'Rapporto capovolto: Δvruntime = Δt · 1024 / w, non Δt · w / 1024.'],
      [dt, 'Ignora il peso: il vruntime avanza come il tempo reale solo per nice = 0.'],
      [dt * 1024, 'Moltiplica per 1024 senza dividere per il peso.'],
    ];
    const o = numOpts(v, cands, r, {
      unit: 'ms',
      decimals: 2,
      fallbackNote: 'Non applica Δvruntime = Δt · 1024 / w.',
    });
    const stem = `In Linux CFS un processo con nice = ${nice} (peso w = ${w}; peso di nice 0: 1024) esegue per ${dt} ms di tempo reale. Di quanto avanza il suo vruntime?`;
    const ex = `Δvruntime = Δt · 1024 / w = ${dt} · 1024 / ${w} = ${fmt(v, 2)} ms.`;
    return build(d, stem, o.answer, o, ex);
  }

  if (kind === 'ratio') {
    const [na, nb] = r.shuffle(NICE_POOL).slice(0, 2) as [number, number];
    const wa = niceWeight(na);
    const wb = niceWeight(nb);
    const dt = r.int(2, 10);
    const rv = wa / wb;
    const cands: [number, string][] = [
      [wb / wa, 'Rapporto capovolto: il vruntime avanza più in fretta per il peso minore.'],
      [
        (na - nb) / 10 + 1,
        'Tratta nice come se fosse proporzionale: il legame con il peso è tabulato, non lineare.',
      ],
      [1, 'Dimentica che il vruntime dipende dal peso: a parità di Δt avanza in modo diverso.'],
    ];
    const o = numOpts(rv, cands, r, {
      decimals: 2,
      step: 0.25,
      fallbackNote: 'Il rapporto Δvruntime_B / Δvruntime_A è inverso ai pesi, cioè w_A / w_B.',
    });
    const stem = `In Linux CFS i processi A (nice = ${na}, w = ${wa}) e B (nice = ${nb}, w = ${wb}) eseguono entrambi per ${dt} ms di tempo reale. Quante volte avanza più velocemente il vruntime di B rispetto a quello di A (rapporto Δvruntime_B / Δvruntime_A)?`;
    const ex = `Δvruntime_A = ${dt}·1024/${wa} = ${fmt(deltaVruntime(dt, wa), 2)} ms; Δvruntime_B = ${dt}·1024/${wb} = ${fmt(deltaVruntime(dt, wb), 2)} ms; rapporto = ${wa}/${wb} = ${fmt(rv, 2)}.`;
    return build(d, stem, o.answer, o, ex);
  }

  if (kind === 'slice') {
    const L = r.pick([6, 8, 12, 24]);
    const mg = r.pick([0.5, 0.75, 1, 1.5]);
    const n = d === 1 ? r.pick([2, 3, 4, 6]) : r.pick([4, 8, 12, 16, 24, 32]);
    const s = cfsTimeSlice(n, L, mg);
    const cands: [number, string][] = [
      [L / n, 'Divide solo sched_latency per n: non applica il minimo di min_granularity.'],
      [mg, 'Usa sempre min_granularity, anche quando sched_latency/n è più grande.'],
      [L / (n + 1), 'Divide per n + 1 invece che per n.'],
      [L * n, 'Moltiplica invece di dividere.'],
    ];
    const o = numOpts(s, cands, r, {
      unit: 'ms',
      decimals: 2,
      fallbackNote: 'Non applica slice = max(sched_latency / n, min_granularity).',
    });
    const stem = `In Linux CFS sched_latency = ${fmt(L, 0)} ms e sched_min_granularity = ${fmt(mg, 2)} ms. Quanto dura il time slice di ciascun processo con n = ${n} processi pronti (tutti con lo stesso peso)?`;
    const ex = `Time slice = max(sched_latency / n, min_granularity) = max(${fmt(L, 0)}/${n}, ${fmt(mg, 2)}) = max(${fmt(L / n, 2)}, ${fmt(mg, 2)}) = ${msText(s)}.`;
    return build(d, stem, o.answer, o, ex);
  }

  if (kind === 'share' || kind === 'share3') {
    const n = kind === 'share3' ? 3 : r.int(2, 3);
    const nices = Array.from({ length: n }, () => r.pick([-5, 0, 0, 5, 10]));
    if (new Set(nices).size === 1) nices[0] = nices[0]! === 5 ? 0 : 5;
    const ws = nices.map(niceWeight);
    const sh = cfsShares(ws);
    const x = r.int(0, n - 1);
    const dec = decimalsFor([sh[x]! * 100], 1);
    const inv = ws.map((w) => 1 / w);
    const invSum = inv.reduce((a, b) => a + b, 0);
    const lin = nices.map((v) => 20 - v);
    const linSum = lin.reduce((a, b) => a + b, 0);
    const cands: [number, string][] = [
      [
        (inv[x]! / invSum) * 100,
        'Usa pesi invertiti: più nice basso significa più peso, quindi più CPU.',
      ],
      [100 / n, 'Divide la CPU in parti uguali, ignorando i pesi.'],
      [
        (lin[x]! / linSum) * 100,
        'Assume che la quota sia lineare nel nice (20 − nice): il legame è la tabella dei pesi.',
      ],
      [(ws[x]! / 1024) * 100, 'Divide per il peso di nice 0 invece che per la somma dei pesi.'],
    ];
    const o = numOpts(sh[x]! * 100, cands, r, {
      unit: '%',
      decimals: dec,
      fallbackNote: 'La quota nel lungo periodo è w_i / Σw.',
    });
    const lines = nices.map((v, i) => `${IDS[i]} (nice = ${v}, w = ${ws[i]})`).join(', ');
    const stem = `In Linux CFS i processi sono sempre pronti: ${lines}. Quale quota di CPU riceve ${IDS[x]} nel lungo periodo?`;
    const ex = `Quota = w_i / Σw = ${ws[x]} / (${ws.join(' + ')}) = ${ws[x]}/${ws.reduce((a, b) => a + b, 0)} = ${pctText(sh[x]!, dec)}.`;
    return build(d, stem, o.answer, o, ex);
  }

  if (kind === 'wake') {
    const L = r.pick([6, 8, 12]);
    const M = r.int(30, 80);
    const clamp = r.chance(0.5);
    const v = clamp ? M - L - r.int(2, 15) : M - L + r.int(0, L + 3);
    const ans = wakeupVruntime(v, M, L);
    const cands: [number, string][] = [
      [
        v,
        'Lascia invariato il vruntime del processo: un lungo sonno gli darebbe un credito eccessivo.',
      ],
      [M, 'Imposta min_vruntime: è la regola per i nuovi processi, non per i risvegli.'],
      [
        M - L,
        'Applica sempre il valore min_vruntime − sched_latency, senza prendere il massimo con il vruntime attuale.',
      ],
      [Math.min(v, M - L), 'Usa il minimo invece del massimo.'],
    ];
    const o = numOpts(ans, cands, r, {
      unit: 'ms',
      decimals: 0,
      step: 1,
      fallbackNote: 'Al risveglio CFS assegna max(vruntime, min_vruntime − sched_latency).',
    });
    const stem = `In Linux CFS un processo si risveglia dopo un periodo di sonno con vruntime = ${v} ms. In quel momento min_vruntime = ${M} ms e sched_latency = ${L} ms. Quale vruntime gli assegna lo scheduler al risveglio?`;
    const ex = `vruntime = max(v, min_vruntime − sched_latency) = max(${v}, ${M} − ${L}) = max(${v}, ${M - L}) = ${ans} ms.`;
    return build(d, stem, o.answer, o, ex);
  }

  // seq: primi k vincitori con pesi diversi
  const n = 3;
  const nices = r.shuffle([-5, 0, 3, 5, 10]).slice(0, n);
  const procs = nices.map((nc, i) => ({ id: IDS[i]!, weight: niceWeight(nc) }));
  const dt = r.pick([2, 3, 4]);
  const k = 6;
  const run = cfsRun(procs, k, dt);
  const seq = run.map((s) => s.winner);
  const inv = cfsRun(procs, k, dt, 'inverse').map((s) => s.winner);
  const ign = cfsRun(procs, k, dt, 'ignore').map((s) => s.winner);
  const answer = seqText(seq);
  const cands: [string, string][] = [
    [
      seqText(inv),
      'Fa avanzare il vruntime di Δt·w/1024 (pesi invertiti): i processi più pesanti verrebbero penalizzati.',
    ],
    [
      seqText(ign),
      'Ignora i pesi: il vruntime avanza come il tempo reale e l’ordine diventa round robin.',
    ],
  ];
  const o = txtOpts(
    answer,
    cands,
    seqFallbacks(
      seq,
      procs.map((p) => p.id),
    ),
    r,
    'Non segue a ogni quanto la scelta del vruntime minimo con incremento Δt · 1024 / w.',
  );
  const stem =
    `In Linux CFS tre processi partono con vruntime = 0: ${procs.map((p, i) => `${p.id} (nice = ${nices[i]}, w = ${p.weight})`).join(', ')}. ` +
    `Ad ogni quanto di ${dt} ms va in esecuzione il processo con vruntime minimo (a parità vince il primo in ordine alfabetico). Qual è la sequenza dei vincitori nei primi ${k} quanti?`;
  const rows = run.map((s, i) => [
    i + 1,
    s.winner,
    ...procs.map((p) => fmt(s.vruntimes[p.id]!, 2)),
  ]);
  const ex =
    `Dopo ogni quanto il vincitore avanza di Δt·1024/w.\n\n` +
    mdTable(['Quanto', 'Vincitore', ...procs.map((p) => `vruntime ${p.id}`)], rows);
  return build(d, stem, answer, o, ex);
};

export const GENERATORS: Record<string, Generator> = {
  'sched2.mlfq': mlfq,
  'sched2.decay': decay,
  'sched2.lottery': lottery,
  'sched2.stride': stride,
  'sched2.cfs': cfs,
};
