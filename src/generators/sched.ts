// Generatori della famiglia 'sched' (Lez. 2.2): FCFS, SJF, SRTF, Round Robin, burst CPU–I/O.
// Risposta e distrattori sono calcolati col motore `src/engine/scheduling.ts`.

import type { Difficulty, Generator, QuestionData } from '../engine/question';
import type { Rng } from '../engine/rng';
import {
  IDLE,
  schedule,
  type Policy,
  type Proc,
  type ProcMetrics,
  type SchedResult,
} from '../engine/scheduling';
import { mdTable, numericOptions } from './util';

export type SchedMetric = 'avgWait' | 'avgTat' | 'avgResp' | 'comp' | 'wait';
export type SchedKind = 'sched.fcfs' | 'sched.sjf' | 'sched.srtf' | 'sched.rr' | 'sched.io';

/** Struttura generata: tutto ciò che serve a ricalcolare la risposta. */
export interface SchedSpec {
  kind: SchedKind;
  procs: Proc[];
  policy: Policy;
  quantum?: number;
  metric: SchedMetric;
  /** Processo di riferimento per `comp` e `wait`. */
  target?: string;
}

const isAvg = (m: SchedMetric) => m.startsWith('avg');

type Field = 'wait' | 'tat' | 'resp' | 'comp';
const FIELD: Record<SchedMetric, Field> = {
  avgWait: 'wait',
  avgTat: 'tat',
  avgResp: 'resp',
  comp: 'comp',
  wait: 'wait',
};

function rowValue(m: ProcMetrics, f: Field): number {
  switch (f) {
    case 'wait':
      return m.waiting;
    case 'tat':
      return m.turnaround;
    case 'resp':
      return m.response;
    case 'comp':
      return m.completion;
  }
}

/** Valore della grandezza richiesta: media sui processi o valore del processo `target`. */
export function schedValue(
  res: SchedResult,
  spec: Pick<SchedSpec, 'metric' | 'target'>,
  f: (m: ProcMetrics) => number = (m) => rowValue(m, FIELD[spec.metric]),
): number {
  if (isAvg(spec.metric)) return res.metrics.reduce((a, m) => a + f(m), 0) / res.metrics.length;
  const row = res.metrics.find((m) => m.id === spec.target);
  if (!row) throw new Error(`Processo ${spec.target} non trovato`);
  return f(row);
}

/** Risposta numerica attesa per una struttura generata. */
export function solveSpec(spec: SchedSpec): number {
  const res = schedule(spec.procs, { policy: spec.policy, quantum: spec.quantum });
  return schedValue(res, spec);
}

// --- Generazione dei dati -------------------------------------------------------------------

function genPlain(r: Rng, d: Difficulty): Proc[] {
  const n = d + 2;
  const maxArr = [4, 6, 5][d - 1]!;
  const maxBurst = [6, 8, 8][d - 1]!;
  const arr = Array.from({ length: n }, () => r.int(0, maxArr)).sort((a, b) => a - b);
  if (d === 1) arr[0] = 0;
  return arr.map((a, i) => ({ id: `P${i + 1}`, arrival: a, bursts: [r.int(1, maxBurst)] }));
}

function genIo(r: Rng, d: Difficulty): Proc[] {
  const n = d + 2;
  const arr = Array.from({ length: n }, () => r.int(0, [4, 6, 6][d - 1]!)).sort((a, b) => a - b);
  const withIo = new Set(r.shuffle([...Array(n).keys()]).slice(0, d === 1 ? 1 : d === 2 ? 2 : 3));
  return arr.map((a, i) => {
    const bursts = [r.int(1, 5)];
    if (withIo.has(i)) {
      const pairs = d === 3 && r.chance(0.4) ? 2 : 1;
      for (let k = 0; k < pairs; k++) bursts.push(r.int(1, 5), r.int(1, 5));
    }
    return { id: `P${i + 1}`, arrival: a, bursts };
  });
}

function pickMetric(r: Rng, procs: Proc[]): Pick<SchedSpec, 'metric' | 'target'> {
  const x = r.next();
  const target = r.pick(procs).id;
  if (x < 0.5) return { metric: 'avgWait' };
  if (x < 0.65) return { metric: 'avgTat' };
  if (x < 0.8) return { metric: 'avgResp' };
  if (x < 0.9) return { metric: 'comp', target };
  return { metric: 'wait', target };
}

/** Politiche alternative (errore «politica sbagliata») con relativa descrizione. */
function altPolicies(spec: SchedSpec): { opts: Parameters<typeof schedule>[1]; note: string }[] {
  const q = spec.quantum;
  switch (spec.policy) {
    case 'fcfs':
      return [
        { opts: { policy: 'sjf' }, note: 'Hai applicato SJF (burst minore) invece di FCFS.' },
      ];
    case 'sjf':
      return [
        {
          opts: { policy: 'fcfs' },
          note: 'Hai servito i processi in ordine di arrivo (FCFS), non per burst minore.',
        },
        {
          opts: { policy: 'srtf' },
          note: 'Hai applicato la prelazione (SRTF), ma SJF è non preemptive.',
        },
      ];
    case 'srtf':
      return [
        {
          opts: { policy: 'sjf' },
          note: 'Hai trattato il caso come SJF non preemptive, ignorando la prelazione.',
        },
        { opts: { policy: 'fcfs' }, note: 'Hai servito i processi in ordine di arrivo (FCFS).' },
      ];
    case 'rr':
      return [
        {
          opts: { policy: 'rr', quantum: q, rrPreemptedFirst: true },
          note: 'Ordine di coda errato: il processo prelazionato va in coda dopo i nuovi arrivi dello stesso istante.',
        },
        { opts: { policy: 'fcfs' }, note: 'Hai ignorato il quanto (FCFS).' },
      ];
  }
}

interface Cand {
  value: number;
  note: string;
}

function candidates(spec: SchedSpec, res: SchedResult, r: Rng): Cand[] {
  const f = FIELD[spec.metric];
  const val = (fn: (m: ProcMetrics) => number) => schedValue(res, spec, fn);
  const out: Cand[] = [];
  const hasIo = res.metrics.some((m) => m.io > 0);
  if (f === 'wait') {
    out.push({
      value: val((m) => m.turnaround),
      note: 'Hai calcolato il turnaround (completamento − arrivo) invece dell’attesa: mancano le sottrazioni dei burst.',
    });
    out.push({
      value: val((m) => m.completion - m.cpu - m.io),
      note: 'Hai sottratto i burst dal completamento ma non l’istante di arrivo.',
    });
    if (hasIo)
      out.push({
        value: val((m) => m.waiting + m.io),
        note: 'Non hai sottratto i burst di I/O: il tempo in I/O non è attesa in coda.',
      });
  } else if (f === 'tat') {
    out.push({
      value: val((m) => m.waiting),
      note: 'Hai calcolato l’attesa invece del turnaround (completamento − arrivo).',
    });
    out.push({
      value: val((m) => m.completion),
      note: 'Hai usato il tempo di completamento senza sottrarre l’arrivo.',
    });
  } else if (f === 'resp') {
    out.push({
      value: val((m) => m.firstStart),
      note: 'Hai usato l’istante del primo avvio senza sottrarre l’arrivo.',
    });
    out.push({
      value: val((m) => m.waiting),
      note: 'Hai calcolato l’attesa totale invece della risposta (primo avvio − arrivo).',
    });
  } else {
    out.push({
      value: val((m) => m.turnaround),
      note: 'Hai calcolato il turnaround (completamento − arrivo) invece dell’istante di completamento.',
    });
  }
  for (const a of altPolicies(spec)) {
    out.push({ value: schedValue(schedule(spec.procs, a.opts), spec), note: a.note });
  }
  return r.shuffle(out);
}

// --- Testo ----------------------------------------------------------------------------------

const POLICY_NAME: Record<Policy, string> = {
  fcfs: 'FCFS',
  sjf: 'SJF non preemptive',
  srtf: 'SRTF (STCF, preemptive)',
  rr: 'Round Robin',
};

const QUESTION: Record<SchedMetric, string> = {
  avgWait: 'Qual è il tempo di attesa medio?',
  avgTat: 'Qual è il tempo di turnaround medio?',
  avgResp: 'Qual è il tempo di risposta medio?',
  comp: 'In quale istante termina il processo {t}?',
  wait: 'Qual è il tempo di attesa del processo {t}?',
};

function describeBursts(p: Proc, io: boolean): string {
  if (!io) return String(p.bursts[0]);
  return p.bursts.map((b, i) => (i % 2 === 0 ? `CPU ${b}` : `I/O ${b}`)).join(' → ');
}

function buildStem(spec: SchedSpec): string {
  const io = spec.kind === 'sched.io';
  const header = ['Processo', 'Arrivo (ms)', io ? 'Sequenza CPU–I/O (ms)' : 'Burst CPU (ms)'];
  const table = mdTable(
    header,
    spec.procs.map((p) => [p.id, p.arrival, describeBursts(p, io)]),
  );
  const pol =
    spec.policy === 'rr'
      ? `Round Robin con quanto q = ${spec.quantum} ms`
      : POLICY_NAME[spec.policy];
  const rules: string[] = ['Il context switch ha costo nullo.'];
  if (spec.policy === 'fcfs') rules.push('A parità di arrivo vale l’ordine degli indici.');
  if (spec.policy === 'sjf')
    rules.push(
      'A parità di burst si sceglie il processo arrivato prima, poi quello con indice minore.',
    );
  if (spec.policy === 'srtf')
    rules.push(
      'La prelazione avviene solo se il nuovo arrivato ha un tempo residuo strettamente minore; a parità si sceglie l’arrivo prima, poi l’indice.',
    );
  if (spec.policy === 'rr')
    rules.push(
      'Un processo che arriva durante il quanto (o nell’istante in cui scade) entra in coda prima del processo prelazionato; se il burst termina prima del quanto si passa subito al successivo.',
    );
  if (io) {
    rules.push(
      'Ogni processo alterna burst di CPU e di I/O; i dispositivi di I/O non hanno contesa (le operazioni di processi diversi procedono in parallelo).',
      'Al termine dell’I/O il processo rientra nella coda dei pronti come un nuovo arrivo; a parità di istante i nuovi arrivi precedono i rientri da I/O.',
    );
  }
  const q = QUESTION[spec.metric].replace('{t}', spec.target ?? '');
  return `Si considerino i processi seguenti, schedulati con ${pol}.\n\n${table}\n\n${rules.join(' ')}\n\n${q}`;
}

function gantt(res: SchedResult): string {
  const body = res.timeline
    .map((s) => `${s.pid === IDLE ? 'idle' : s.pid} ${s.start}–${s.end}`)
    .join(' | ');
  return '```\n| ' + body + ' |\n```';
}

const FORMULA: Record<Field, string> = {
  wait: 'attesa = completamento − arrivo − burst CPU − burst I/O',
  tat: 'turnaround = completamento − arrivo',
  resp: 'risposta = primo avvio − arrivo',
  comp: 'completamento = istante in cui termina l’ultimo burst di CPU (dal diagramma di Gantt)',
};

function buildExplanation(spec: SchedSpec, res: SchedResult, answerText: string): string {
  const table = mdTable(
    [
      'Processo',
      'Arrivo',
      'CPU',
      'I/O',
      'Primo avvio',
      'Completamento',
      'Turnaround',
      'Attesa',
      'Risposta',
    ],
    res.metrics.map((m) => [
      m.id,
      m.arrival,
      m.cpu,
      m.io,
      m.firstStart,
      m.completion,
      m.turnaround,
      m.waiting,
      m.response,
    ]),
  );
  const f = FIELD[spec.metric];
  let calc: string;
  if (isAvg(spec.metric)) {
    const vals = res.metrics.map((m) => rowValue(m, f));
    calc = `Media: (${vals.join(' + ')}) / ${vals.length} = ${answerText}.`;
  } else {
    calc = `Per ${spec.target}: ${answerText}.`;
  }
  return `Diagramma di Gantt (ms):\n\n${gantt(res)}\n\n${table}\n\nFormula: ${FORMULA[f]}. ${calc}`;
}

// --- Costruzione quesito --------------------------------------------------------------------

function makeSpec(kind: SchedKind, r: Rng, d: Difficulty): SchedSpec {
  let policy: Policy;
  switch (kind) {
    case 'sched.fcfs':
      policy = 'fcfs';
      break;
    case 'sched.sjf':
      policy = 'sjf';
      break;
    case 'sched.srtf':
      policy = 'srtf';
      break;
    case 'sched.rr':
      policy = 'rr';
      break;
    case 'sched.io':
      policy = r.pick(
        d === 1
          ? (['fcfs'] as const)
          : d === 2
            ? (['fcfs', 'rr', 'sjf'] as const)
            : (['rr', 'srtf', 'sjf'] as const),
      );
      break;
  }
  const quantum = policy === 'rr' ? r.int(2, d === 1 ? 3 : 4) : undefined;
  let spec!: SchedSpec;
  for (let attempt = 0; attempt < 40; attempt++) {
    const procs = kind === 'sched.io' ? genIo(r, d) : genPlain(r, d);
    spec = { kind, procs, policy, quantum, ...pickMetric(r, procs) };
    // Scarta i casi banali: la politica sbagliata deve dare un risultato diverso.
    const ans = solveSpec(spec);
    const alt = altPolicies(spec)[0]!;
    if (Math.abs(schedValue(schedule(procs, alt.opts), spec) - ans) > 1e-9) break;
  }
  return spec;
}

export function buildSched(
  kind: SchedKind,
  r: Rng,
  d: Difficulty,
): { spec: SchedSpec; data: QuestionData } {
  const spec = makeSpec(kind, r, d);
  const res = schedule(spec.procs, { policy: spec.policy, quantum: spec.quantum });
  const answer = schedValue(res, spec);
  const decimals = isAvg(spec.metric) ? 2 : 0;
  const cands = candidates(spec, res, r);
  const num = numericOptions(
    answer,
    cands.map((c) => c.value),
    r,
    { decimals, unit: 'ms' },
  );
  const notes = num.values.map(
    (v) =>
      cands.find((c) => Math.abs(c.value - v) < 1e-9)?.note ??
      'Valore ottenuto con un errore di calcolo nel diagramma di Gantt.',
  ) as [string, string, string];
  return {
    spec,
    data: {
      difficulty: d,
      stem: buildStem(spec),
      answer: num.answer,
      distractors: num.distractors,
      explanation: buildExplanation(spec, res, num.answer),
      notes,
      sourceRef: 'Lez. 2.2',
    },
  };
}

const gen =
  (kind: SchedKind): Generator =>
  (r, d) =>
    buildSched(kind, r, d).data;

export const GENERATORS: Record<string, Generator> = {
  'sched.fcfs': gen('sched.fcfs'),
  'sched.sjf': gen('sched.sjf'),
  'sched.srtf': gen('sched.srtf'),
  'sched.rr': gen('sched.rr'),
  'sched.io': gen('sched.io'),
};
