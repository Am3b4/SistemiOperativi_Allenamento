// Motore di scheduling CPU (Lez. 2.2): FCFS, SJF non preemptive, SRTF, Round Robin, burst CPU–I/O.
// TypeScript puro e deterministico; tempi interi, context switch = 0, simulazione a passi unitari.
//
// Convenzioni:
// - attesa = completamento − arrivo − Σ burst CPU − Σ burst I/O; turnaround = completamento − arrivo;
//   risposta = primo avvio − arrivo.
// - Coda pronti FCFS/RR: ordine di ingresso. Allo stesso istante entrano, nell'ordine: nuovi arrivi
//   (per indice), rientri da I/O (per indice), poi il processo prelazionato dal quanto RR
//   (con `rrPreemptedFirst: true` il prelazionato precede arrivi e rientri: ordine errato, solo per distrattori).
// - SJF/SRTF: si sceglie il burst (resto) minore; spareggio: arrivo originale minore, poi indice.
//   SRTF prelaziona solo se il resto del candidato è strettamente minore.
// - I/O: i processi in I/O non competono (parallelismo senza contesa); a fine I/O rientrano come nuovi arrivi.
// - CPU idle se nessun processo è pronto.

export type Policy = 'fcfs' | 'sjf' | 'srtf' | 'rr';

/** `bursts` alterna CPU, I/O, CPU, … (lunghezza dispari, valori interi ≥ 1). */
export interface Proc {
  id: string;
  arrival: number;
  bursts: number[];
}

export interface SchedOptions {
  policy: Policy;
  /** Obbligatorio per 'rr'. */
  quantum?: number;
  /** Solo distrattori: il prelazionato RR entra in coda prima degli arrivi dello stesso istante. */
  rrPreemptedFirst?: boolean;
}

export const IDLE = 'idle';

export interface Slice {
  pid: string;
  start: number;
  end: number;
}

export interface ProcMetrics {
  id: string;
  arrival: number;
  cpu: number;
  io: number;
  firstStart: number;
  completion: number;
  turnaround: number;
  waiting: number;
  response: number;
}

export interface SchedResult {
  timeline: Slice[];
  metrics: ProcMetrics[];
  avg: { waiting: number; turnaround: number; response: number; completion: number };
  makespan: number;
}

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

function validate(procs: Proc[], opts: SchedOptions): void {
  if (procs.length === 0) throw new Error('Nessun processo');
  if (new Set(procs.map((p) => p.id)).size !== procs.length) throw new Error('ID duplicati');
  for (const p of procs) {
    if (!Number.isInteger(p.arrival) || p.arrival < 0)
      throw new Error(`Arrivo non valido per ${p.id}`);
    if (p.bursts.length % 2 === 0) throw new Error(`Sequenza CPU–I/O non valida per ${p.id}`);
    if (p.bursts.some((b) => !Number.isInteger(b) || b < 1))
      throw new Error(`Burst non valido per ${p.id}`);
  }
  if (opts.policy === 'rr' && !(Number.isInteger(opts.quantum) && opts.quantum! >= 1))
    throw new Error('Quanto non valido');
}

export function schedule(procs: Proc[], opts: SchedOptions): SchedResult {
  validate(procs, opts);
  const n = procs.length;
  const { policy } = opts;
  const quantum = opts.quantum ?? Infinity;
  const idx = procs.map(() => 0);
  const rem = procs.map((p) => p.bursts[0]!);
  const ioEnd = procs.map(() => -1);
  const inIo = procs.map(() => false);
  const firstStart = procs.map(() => -1);
  const completion = procs.map(() => -1);
  const timeline: Slice[] = [];
  const queue: number[] = [];
  let running = -1;
  let qUsed = 0;
  let left = n;

  const better = (a: number, b: number) =>
    rem[a]! - rem[b]! || procs[a]!.arrival - procs[b]!.arrival || a - b;
  const take = (): number => {
    if (policy === 'fcfs' || policy === 'rr') return queue.shift()!;
    let bi = 0;
    for (let k = 1; k < queue.length; k++) if (better(queue[k]!, queue[bi]!) < 0) bi = k;
    return queue.splice(bi, 1)[0]!;
  };

  for (let t = 0; left > 0; t++) {
    if (t > 100000) throw new Error('Simulazione non terminata');
    let preempted = -1;
    if (running >= 0) {
      if (rem[running] === 0) {
        const i = running;
        running = -1;
        if (idx[i]! + 1 >= procs[i]!.bursts.length) {
          completion[i] = t;
          left--;
        } else {
          ioEnd[i] = t + procs[i]!.bursts[idx[i]! + 1]!;
          inIo[i] = true;
          idx[i] = idx[i]! + 2;
          rem[i] = procs[i]!.bursts[idx[i]!]!;
        }
      } else if (policy === 'rr' && qUsed >= quantum) {
        preempted = running;
        running = -1;
      }
    }
    if (left === 0) break;
    if (preempted >= 0 && opts.rrPreemptedFirst) queue.push(preempted);
    procs.forEach((p, i) => {
      if (p.arrival === t) queue.push(i);
    });
    procs.forEach((_, i) => {
      if (inIo[i] && ioEnd[i] === t) {
        inIo[i] = false;
        queue.push(i);
      }
    });
    if (preempted >= 0 && !opts.rrPreemptedFirst) queue.push(preempted);

    if (policy === 'srtf' && running >= 0 && queue.length > 0) {
      let bi = 0;
      for (let k = 1; k < queue.length; k++) if (better(queue[k]!, queue[bi]!) < 0) bi = k;
      if (rem[queue[bi]!]! < rem[running]!) {
        queue.push(running);
        running = -1;
      }
    }
    if (running < 0 && queue.length > 0) {
      running = take();
      qUsed = 0;
    }

    const pid = running >= 0 ? procs[running]!.id : IDLE;
    const last = timeline[timeline.length - 1];
    if (last && last.pid === pid && last.end === t) last.end = t + 1;
    else timeline.push({ pid, start: t, end: t + 1 });
    if (running >= 0) {
      if (firstStart[running] === -1) firstStart[running] = t;
      rem[running] = rem[running]! - 1;
      qUsed++;
    }
  }

  const metrics: ProcMetrics[] = procs.map((p, i) => {
    const cpu = sum(p.bursts.filter((_, k) => k % 2 === 0));
    const io = sum(p.bursts.filter((_, k) => k % 2 === 1));
    const turnaround = completion[i]! - p.arrival;
    return {
      id: p.id,
      arrival: p.arrival,
      cpu,
      io,
      firstStart: firstStart[i]!,
      completion: completion[i]!,
      turnaround,
      waiting: turnaround - cpu - io,
      response: firstStart[i]! - p.arrival,
    };
  });
  const mean = (f: (m: ProcMetrics) => number) => sum(metrics.map(f)) / n;
  return {
    timeline,
    metrics,
    avg: {
      waiting: mean((m) => m.waiting),
      turnaround: mean((m) => m.turnaround),
      response: mean((m) => m.response),
      completion: mean((m) => m.completion),
    },
    makespan: Math.max(...completion),
  };
}
