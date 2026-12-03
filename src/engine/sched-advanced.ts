// Scheduling avanzato (Lez. 2.3): MLFQ, priorità con decadimento (stile FreeBSD), lottery, stride, CFS.
// Modulo puro: nessuna dipendenza da UI/storage.

const EPS = 1e-9;

// ---------------------------------------------------------------------------------------------
// MLFQ
// ---------------------------------------------------------------------------------------------

export interface MlfqLevel {
  /** CPU totale (cumulativa) consentita nel livello prima della retrocessione; Infinity = ultimo. */
  allotment: number;
  /** Time slice del livello (RR); Infinity = FIFO. */
  slice: number;
}

export interface MlfqJob {
  id: string;
  arrival: number;
  burst: number;
}

export interface MlfqConfig {
  levels: MlfqLevel[];
  /** Periodo S del priority boost (assente = nessun boost). */
  boost?: number;
  /** Se false i nuovi arrivi non prelazionano il job in esecuzione (default true). */
  preempt?: boolean;
}

export interface MlfqSegment {
  start: number;
  end: number;
  job: string;
  level: number;
}

export interface MlfqResult {
  segments: MlfqSegment[];
  completion: Record<string, number>;
  demotions: { t: number; job: string; from: number; to: number }[];
  boosts: number[];
  /** Coda in cui si trova il job all'inizio dell'unità [t, t+1); null se non presente. */
  levelAt(job: string, t: number): number | null;
  /** Job in esecuzione in [t, t+1); null se la CPU è inattiva. */
  runningAt(t: number): string | null;
}

/**
 * Simula un MLFQ con job solo CPU-bound, a passi unitari (tempi interi).
 * Convenzioni: i nuovi job entrano in coda a Q0; gli arrivi all'istante t entrano prima di un job
 * che ruota alla fine del suo slice a t; un job prelazionato resta in testa alla sua coda e al
 * rientro riparte con lo slice intero (l'allotment consumato resta); l'allotment è cumulativo;
 * al boost (t multiplo di S) tutti i job presenti tornano in Q0 in ordine alfabetico, con
 * allotment e slice azzerati.
 */
export function simulateMlfq(jobs: MlfqJob[], cfg: MlfqConfig): MlfqResult {
  const { levels, boost } = cfg;
  const preempt = cfg.preempt ?? true;
  if (levels.length === 0) throw new Error('Servono almeno una coda');
  for (const j of jobs) {
    if (!Number.isInteger(j.arrival) || !Number.isInteger(j.burst) || j.arrival < 0 || j.burst <= 0)
      throw new Error(`Job non valido: ${j.id}`);
  }
  const rem = new Map(jobs.map((j) => [j.id, j.burst]));
  const lvl = new Map(jobs.map((j) => [j.id, 0]));
  const usedA = new Map(jobs.map((j) => [j.id, 0]));
  const usedS = new Map(jobs.map((j) => [j.id, 0]));
  const queues: string[][] = levels.map(() => []);
  const completion: Record<string, number> = {};
  const demotions: MlfqResult['demotions'] = [];
  const boosts: number[] = [];
  const raw: { t: number; job: string; level: number }[] = [];
  const snaps: Map<string, number>[] = [];
  let t = 0;
  let current: string | null = null;
  let left = jobs.length;
  const horizon = 100000;

  const admit = () => {
    for (const j of jobs) if (j.arrival === t) queues[0]!.push(j.id);
  };
  const boostIfDue = () => {
    if (!boost || t === 0 || t % boost !== 0) return;
    const all = queues.flat().sort();
    if (all.length === 0) return;
    boosts.push(t);
    for (const q of queues) q.length = 0;
    for (const id of all) {
      queues[0]!.push(id);
      lvl.set(id, 0);
      usedA.set(id, 0);
      usedS.set(id, 0);
    }
  };
  const head = (): string | null => {
    for (const q of queues) if (q.length > 0) return q[0]!;
    return null;
  };

  admit();
  while (left > 0) {
    if (t > horizon) throw new Error('Simulazione MLFQ non terminata');
    const snap = new Map<string, number>();
    queues.forEach((q, i) => q.forEach((id) => snap.set(id, i)));
    snaps[t] = snap;

    let chosen = head();
    if (!preempt && current && queues[lvl.get(current)!]![0] === current) chosen = current;
    if (current && chosen !== current && snap.has(current)) usedS.set(current, 0);
    current = chosen;

    if (chosen === null) {
      t++;
      admit();
      boostIfDue();
      continue;
    }
    const l = lvl.get(chosen)!;
    raw.push({ t, job: chosen, level: l });
    rem.set(chosen, rem.get(chosen)! - 1);
    usedA.set(chosen, usedA.get(chosen)! + 1);
    usedS.set(chosen, usedS.get(chosen)! + 1);
    t++;
    admit();
    const q = queues[l]!;
    if (rem.get(chosen) === 0) {
      q.shift();
      completion[chosen] = t;
      left--;
      current = null;
    } else if (usedA.get(chosen)! >= levels[l]!.allotment && l < levels.length - 1) {
      q.shift();
      queues[l + 1]!.push(chosen);
      lvl.set(chosen, l + 1);
      usedA.set(chosen, 0);
      usedS.set(chosen, 0);
      demotions.push({ t, job: chosen, from: l, to: l + 1 });
      current = null;
    } else if (usedS.get(chosen)! >= levels[l]!.slice) {
      q.shift();
      q.push(chosen);
      usedS.set(chosen, 0);
      current = null;
    }
    boostIfDue();
  }

  const segments: MlfqSegment[] = [];
  for (const s of raw) {
    const last = segments[segments.length - 1];
    if (last && last.end === s.t && last.job === s.job && last.level === s.level)
      last.end = s.t + 1;
    else segments.push({ start: s.t, end: s.t + 1, job: s.job, level: s.level });
  }
  const runAt = new Map(raw.map((s) => [s.t, s.job]));
  return {
    segments,
    completion,
    demotions,
    boosts,
    levelAt: (job, at) => snaps[at]?.get(job) ?? null,
    runningAt: (at) => runAt.get(at) ?? null,
  };
}

// ---------------------------------------------------------------------------------------------
// Priorità con decadimento (FreeBSD): P = base + cpu_usage/2, valore più basso = più prioritario
// ---------------------------------------------------------------------------------------------

export interface DecayOptions {
  /** Se false il cpu_usage non viene dimezzato (errore tipico). Default true. */
  halve?: boolean;
  /** Divisore di cpu_usage nella priorità (default 2). */
  divisor?: number;
}

export function decayPriority(base: number, cpuUsage: number, divisor = 2): number {
  return base + cpuUsage / divisor;
}

/**
 * Per ogni secondo: si aggiungono i tick usati (`ran[k]`), poi a fine secondo cpu_usage è dimezzato.
 * Restituisce cpu_usage e priorità dopo ciascun secondo (indice 0 = istante iniziale).
 */
export function decayTrace(
  base: number,
  usage0: number,
  ran: number[],
  opts: DecayOptions = {},
): { usage: number[]; priority: number[] } {
  const { halve = true, divisor = 2 } = opts;
  const usage = [usage0];
  for (const r of ran) {
    const u = usage[usage.length - 1]! + r;
    usage.push(halve ? u / 2 : u);
  }
  return { usage, priority: usage.map((u) => decayPriority(base, u, divisor)) };
}

/** Indice del processo con priorità migliore (valore minore); a parità il primo. */
export function bestPriority(priorities: number[]): number {
  if (priorities.length === 0) throw new Error('Nessun processo');
  let best = 0;
  priorities.forEach((p, i) => {
    if (p < priorities[best]! - EPS) best = i;
  });
  return best;
}

// ---------------------------------------------------------------------------------------------
// Lottery
// ---------------------------------------------------------------------------------------------

function checkTickets(tickets: number[]): number {
  if (tickets.length === 0 || tickets.some((x) => !(x > 0)))
    throw new Error('Biglietti non validi');
  return tickets.reduce((a, b) => a + b, 0);
}

/** P(i) = t_i / Σt. */
export function lotteryProbabilities(tickets: number[]): number[] {
  const total = checkTickets(tickets);
  return tickets.map((x) => x / total);
}

/** Intervalli [from, to] (estremi inclusi, numerazione da 1) in ordine di elenco. */
export function lotteryRanges(tickets: number[]): { from: number; to: number }[] {
  checkTickets(tickets);
  let acc = 0;
  return tickets.map((x) => ({ from: acc + 1, to: (acc += x) }));
}

/** Indice del vincitore per l'estrazione `draw` ∈ [1, Σt]. */
export function lotteryWinner(tickets: number[], draw: number): number {
  const total = checkTickets(tickets);
  if (!Number.isInteger(draw) || draw < 1 || draw > total)
    throw new RangeError('Estrazione fuori range');
  return lotteryRanges(tickets).findIndex((r) => draw >= r.from && draw <= r.to);
}

/** Vittorie per processo su una sequenza di estrazioni. */
export function lotteryWins(tickets: number[], draws: number[]): number[] {
  const wins = tickets.map(() => 0);
  for (const d of draws) wins[lotteryWinner(tickets, d)]!++;
  return wins;
}

/** Quanti attesi per il processo `i` su `quanta` estrazioni. */
export function expectedQuanta(tickets: number[], i: number, quanta: number): number {
  return lotteryProbabilities(tickets)[i]! * quanta;
}

/** Biglietti globali di ciascun processo di un utente con `budget` globali e biglietti locali dati. */
export function currencyToGlobal(budget: number, local: number[]): number[] {
  const total = checkTickets(local);
  return local.map((x) => (budget * x) / total);
}

/** Unfairness U = min(Ca, Cb) / max(Ca, Cb) ∈ [0, 1]; U = 1 se nessuno ha eseguito. */
export function unfairness(ca: number, cb: number): number {
  if (ca < 0 || cb < 0) throw new Error('Quanti negativi');
  const mx = Math.max(ca, cb);
  return mx === 0 ? 1 : Math.min(ca, cb) / mx;
}

// ---------------------------------------------------------------------------------------------
// Stride
// ---------------------------------------------------------------------------------------------

export interface StrideProc {
  id: string;
  tickets: number;
  /** Pass iniziale (default 0). */
  pass?: number;
}

export interface StrideOptions {
  /** Costante W (es. 10000). */
  W: number;
  /** Spareggio: 'first' = primo in elenco (default), 'last' = ultimo. */
  tie?: 'first' | 'last';
  /** 'stride' (corretto) oppure 'tickets' (errore: pass += biglietti). */
  advance?: 'stride' | 'tickets';
}

export const strideOf = (W: number, tickets: number): number => {
  if (!(tickets > 0) || !(W > 0)) throw new Error('W e biglietti devono essere positivi');
  return W / tickets;
};

/** Pass assegnato a un nuovo processo: il minimo tra quelli in esecuzione. */
export function newcomerPass(passes: number[]): number {
  if (passes.length === 0) return 0;
  return Math.min(...passes);
}

export interface StrideStep {
  winner: string;
  /** Pass di tutti i processi dopo l'aggiornamento. */
  passes: Record<string, number>;
}

/** Esegue `ticks` tick: vince il pass minimo, poi pass += stride. */
export function strideRun(procs: StrideProc[], ticks: number, opts: StrideOptions): StrideStep[] {
  if (procs.length === 0) throw new Error('Nessun processo');
  const { W, tie = 'first', advance = 'stride' } = opts;
  const pass = procs.map((p) => p.pass ?? 0);
  const inc = procs.map((p) => (advance === 'stride' ? strideOf(W, p.tickets) : p.tickets));
  const steps: StrideStep[] = [];
  for (let k = 0; k < ticks; k++) {
    let w = 0;
    for (let i = 1; i < procs.length; i++) {
      const less = pass[i]! < pass[w]! - EPS;
      const tied = Math.abs(pass[i]! - pass[w]!) <= EPS;
      if (less || (tied && tie === 'last')) w = i;
    }
    pass[w]! += inc[w]!;
    steps.push({
      winner: procs[w]!.id,
      passes: Object.fromEntries(procs.map((p, i) => [p.id, pass[i]!])),
    });
  }
  return steps;
}

// ---------------------------------------------------------------------------------------------
// Linux CFS
// ---------------------------------------------------------------------------------------------

/** Pesi per nice da −20 a +19 (tabella del kernel). */
export const NICE_WEIGHTS: readonly number[] = [
  88761, 71755, 56483, 46273, 36291, 29154, 23254, 18705, 14949, 11916, 9548, 7620, 6100, 4904,
  3906, 3121, 2501, 1991, 1586, 1277, 1024, 820, 655, 526, 423, 335, 272, 215, 172, 137, 110, 87,
  70, 56, 45, 36, 29, 23, 18, 15,
];
export const NICE_MIN = -20;
export const NICE_MAX = 19;
export const WEIGHT_NICE0 = 1024;

export function niceWeight(nice: number): number {
  if (!Number.isInteger(nice) || nice < NICE_MIN || nice > NICE_MAX)
    throw new RangeError(`nice fuori range: ${nice}`);
  return NICE_WEIGHTS[nice - NICE_MIN]!;
}

/** Δvruntime = Δt · W0 / w. */
export function deltaVruntime(dt: number, weight: number, w0 = WEIGHT_NICE0): number {
  if (!(weight > 0)) throw new Error('Peso non valido');
  return (dt * w0) / weight;
}

/** Time slice = max(sched_latency / n, min_granularity). */
export function cfsTimeSlice(n: number, latency: number, minGran: number): number {
  if (!(n >= 1)) throw new Error('n deve essere >= 1');
  return Math.max(latency / n, minGran);
}

/** Slice pesato (variante del kernel): max(latency · w / Σw, min_granularity). */
export function cfsWeightedSlice(
  weight: number,
  weights: number[],
  latency: number,
  minGran: number,
): number {
  const total = weights.reduce((a, b) => a + b, 0);
  return Math.max((latency * weight) / total, minGran);
}

/** Quota di CPU di ciascun processo = w_i / Σw. */
export function cfsShares(weights: number[]): number[] {
  const total = weights.reduce((a, b) => a + b, 0);
  return weights.map((w) => w / total);
}

/** vruntime al risveglio = max(v, min_vruntime − sched_latency). */
export function wakeupVruntime(v: number, minVruntime: number, latency: number): number {
  return Math.max(v, minVruntime - latency);
}

export interface CfsProc {
  id: string;
  weight: number;
  vruntime?: number;
}

export interface CfsStep {
  winner: string;
  vruntimes: Record<string, number>;
}

/**
 * Esegue `quanta` quanti da `dt`: va in esecuzione il vruntime minimo (a parità il primo in
 * elenco), poi vruntime += Δt·1024/w. `mode`: 'inverse' (errore: Δt·w/1024) o 'ignore' (Δt).
 */
export function cfsRun(
  procs: CfsProc[],
  quanta: number,
  dt: number,
  mode: 'weighted' | 'inverse' | 'ignore' = 'weighted',
): CfsStep[] {
  if (procs.length === 0) throw new Error('Nessun processo');
  const v = procs.map((p) => p.vruntime ?? 0);
  const steps: CfsStep[] = [];
  for (let k = 0; k < quanta; k++) {
    let w = 0;
    for (let i = 1; i < procs.length; i++) if (v[i]! < v[w]! - EPS) w = i;
    const p = procs[w]!;
    v[w]! +=
      mode === 'weighted'
        ? deltaVruntime(dt, p.weight)
        : mode === 'inverse'
          ? (dt * p.weight) / WEIGHT_NICE0
          : dt;
    steps.push({ winner: p.id, vruntimes: Object.fromEntries(procs.map((q, i) => [q.id, v[i]!])) });
  }
  return steps;
}
