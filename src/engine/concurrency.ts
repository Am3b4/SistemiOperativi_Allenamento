// Motore della concorrenza (Lez. 3.1–3.5): interleaving di incrementi non atomici, ticket lock,
// semafori, algoritmo del Banchiere e rilevamento del deadlock. TypeScript puro, deterministico.

// --- 3.1 Interleaving ------------------------------------------------------------------------

/** Micro-operazioni di un incremento non atomico: 0 = load, 1 = add, 2 = store. */
export const INC_OPS = 3;

const finalsCache = new Map<string, number[]>();

/**
 * Insieme (ordinato) dei valori finali possibili di un contatore condiviso di valore iniziale `v0`
 * quando il thread i esegue `ks[i]` incrementi `load/add/store` non atomici (ricerca esaustiva con
 * memoizzazione sullo stato).
 */
export function finalValues(v0: number, ks: number[]): number[] {
  const cacheKey = `${v0}|${ks.join(',')}`;
  const hit = finalsCache.get(cacheKey);
  if (hit) return hit;
  const n = ks.length;
  const total = ks.map((k) => k * INC_OPS);
  const finals = new Set<number>();
  const seen = new Set<string>();
  const pc = new Array<number>(n).fill(0);
  const reg = new Array<number>(n).fill(0);
  const go = (mem: number): void => {
    const key = `${mem}|${pc.join(',')}|${reg.join(',')}`;
    if (seen.has(key)) return;
    seen.add(key);
    let done = true;
    for (let i = 0; i < n; i++) {
      if (pc[i]! >= total[i]!) continue;
      done = false;
      const op = pc[i]! % INC_OPS;
      const oldReg = reg[i]!;
      pc[i]!++;
      if (op === 0) {
        reg[i] = mem;
        go(mem);
      } else if (op === 1) {
        reg[i] = oldReg + 1;
        go(mem);
      } else {
        go(oldReg);
      }
      pc[i]!--;
      reg[i] = oldReg;
    }
    if (done) finals.add(mem);
  };
  go(v0);
  const out = [...finals].sort((a, b) => a - b);
  finalsCache.set(cacheKey, out);
  return out;
}

/** Formula chiusa per `n` thread con `k` incrementi ciascuno: estremi dell'intervallo (tutti i valori intermedi sono raggiungibili). */
export function closedFormRange(v0: number, n: number, k: number): { min: number; max: number } {
  return { min: v0 + (k === 1 ? 1 : 2), max: v0 + n * k };
}

export interface ScheduleTrace {
  final: number;
  /** Valore del contatore dopo ciascun passo. */
  mems: number[];
  /** Valore del registro privato del thread che ha eseguito il passo, dopo il passo. */
  regs: number[];
}

/** Esegue una schedulazione: ogni elemento è l'indice (da 0) del thread che esegue il suo prossimo micro-passo. */
export function runScheduleTrace(v0: number, ks: number[], schedule: number[]): ScheduleTrace {
  const pc = new Array<number>(ks.length).fill(0);
  const reg = new Array<number>(ks.length).fill(0);
  let mem = v0;
  const mems: number[] = [];
  const regs: number[] = [];
  for (const t of schedule) {
    if (t < 0 || t >= ks.length || pc[t]! >= ks[t]! * INC_OPS)
      throw new Error('Schedulazione non valida');
    const op = pc[t]! % INC_OPS;
    if (op === 0) reg[t] = mem;
    else if (op === 1) reg[t] = reg[t]! + 1;
    else mem = reg[t]!;
    pc[t]!++;
    mems.push(mem);
    regs.push(reg[t]!);
  }
  if (pc.some((p, i) => p !== ks[i]! * INC_OPS)) throw new Error('Schedulazione incompleta');
  return { final: mem, mems, regs };
}

/**
 * Schedulazione che raggiunge il minimo (n ≥ 2 thread, k incrementi ciascuno): v0 + 1 se k = 1, altrimenti v0 + 2.
 * k = 1: tutti caricano, poi tutti completano. k ≥ 2: T0 carica; gli altri thread (T1 solo k − 1 incrementi) girano;
 * T0 fa add+store; T1 carica; T0 completa i suoi k − 1 incrementi; T1 fa add+store.
 */
export function minSchedule(n: number, k: number): number[] {
  const rep = (t: number, c: number) => Array<number>(c).fill(t);
  if (k === 1)
    return [
      ...Array.from({ length: n }, (_, t) => t),
      ...Array.from({ length: n }, (_, t) => [t, t]).flat(),
    ];
  const others = Array.from({ length: n - 2 }, (_, i) => rep(i + 2, 3 * k)).flat();
  return [0, ...others, ...rep(1, 3 * (k - 1)), 0, 0, 1, ...rep(0, 3 * (k - 1)), 1, 1];
}

export function runSchedule(v0: number, ks: number[], schedule: number[]): number {
  return runScheduleTrace(v0, ks, schedule).final;
}

// --- 3.2 Ticket lock -------------------------------------------------------------------------

export interface TicketEvent {
  thread: number;
  op: 'lock' | 'unlock';
}

export interface TicketResult {
  ticket: number;
  turn: number;
  /** Thread che detiene il lock (myturn == turn) o null. */
  holder: number | null;
  /** Thread in attesa (spin), in ordine di ticket. */
  waiting: number[];
  /** Ordine di acquisizione del lock. */
  acquired: number[];
  /** Ticket (myturn) assegnato a ciascun thread attivo. */
  myturn: Map<number, number>;
}

/** Simula un ticket lock (FAA su ticket; unlock: turn++). Lancia un errore su eventi incoerenti. */
export function ticketRun(events: TicketEvent[], ticket0 = 0, turn0 = 0): TicketResult {
  let ticket = ticket0;
  let turn = turn0;
  const myturn = new Map<number, number>();
  const acquired: number[] = [];
  const holderOf = (): number | null => {
    for (const [t, m] of myturn) if (m === turn) return t;
    return null;
  };
  for (const e of events) {
    if (e.op === 'lock') {
      if (myturn.has(e.thread)) throw new Error('Thread già in lock/attesa');
      myturn.set(e.thread, ticket++);
      if (myturn.get(e.thread) === turn) acquired.push(e.thread);
    } else {
      if (holderOf() !== e.thread) throw new Error('Unlock da un thread che non detiene il lock');
      myturn.delete(e.thread);
      turn++;
      const h = holderOf();
      if (h !== null) acquired.push(h);
    }
  }
  const waiting = [...myturn.entries()]
    .filter(([, m]) => m !== turn)
    .sort((a, b) => a[1] - b[1])
    .map(([t]) => t);
  return { ticket, turn, holder: holderOf(), waiting, acquired, myturn };
}

// --- 3.4 Semafori ----------------------------------------------------------------------------

export type SemModel = 'posix' | 'dijkstra';

export interface SemOp {
  thread: number;
  op: 'wait' | 'post';
}

export interface SemOptions {
  model?: SemModel;
  /** Errore tipico: risveglia l'ultimo thread bloccato invece del primo. */
  lifo?: boolean;
  /** Errore tipico: la post incrementa sempre il valore, anche se sveglia un thread (modello POSIX). */
  alwaysIncrement?: boolean;
  /** Per le varianti errate: ignora le operazioni di thread bloccati invece di lanciare. */
  lenient?: boolean;
}

export interface SemResult {
  value: number;
  /** Thread ancora bloccati (in ordine di blocco). */
  blocked: number[];
  /** Thread risvegliati, in ordine di risveglio. */
  woken: number[];
  /** Per ogni operazione: thread bloccato (wait) o risvegliato (post), altrimenti null. */
  effects: (number | null)[];
}

/**
 * Semantica: POSIX (valore mai negativo; wait con valore 0 blocca; post con bloccati sveglia il primo
 * senza incrementare) oppure Dijkstra (wait decrementa e blocca se il valore diventa negativo; post
 * incrementa e sveglia se il valore era negativo). I thread bloccati non possono eseguire operazioni.
 */
export function semRun(init: number, ops: SemOp[], opt: SemOptions = {}): SemResult {
  const model = opt.model ?? 'posix';
  let value = init;
  const blocked: number[] = [];
  const woken: number[] = [];
  const effects: (number | null)[] = [];
  const wake = (): number => (opt.lifo ? blocked.pop()! : blocked.shift()!);
  for (const o of ops) {
    if (blocked.includes(o.thread)) {
      if (opt.lenient) {
        effects.push(null);
        continue;
      }
      throw new Error('Un thread bloccato non può eseguire operazioni');
    }
    let eff: number | null = null;
    if (o.op === 'wait') {
      if (model === 'posix') {
        if (value > 0) value--;
        else {
          blocked.push(o.thread);
          eff = o.thread;
        }
      } else {
        value--;
        if (value < 0) {
          blocked.push(o.thread);
          eff = o.thread;
        }
      }
    } else if (model === 'posix') {
      if (blocked.length > 0) {
        eff = wake();
        woken.push(eff);
        if (opt.alwaysIncrement) value++;
      } else value++;
    } else {
      value++;
      if (value <= 0 && blocked.length > 0) {
        eff = wake();
        woken.push(eff);
      }
    }
    effects.push(eff);
  }
  return { value, blocked, woken, effects };
}

// --- 3.5 Banchiere ---------------------------------------------------------------------------

export type Vec = number[];
export type Mat = number[][];

export function needMatrix(max: Mat, alloc: Mat): Mat {
  return max.map((row, i) => row.map((m, j) => m - alloc[i]![j]!));
}

const leq = (a: Vec, b: Vec): boolean => a.every((x, i) => x <= b[i]!);
const add = (a: Vec, b: Vec): Vec => a.map((x, i) => x + b[i]!);

export interface SafetyResult {
  safe: boolean;
  /** Sequenza costruita scegliendo a ogni passo il processo eseguibile di indice più basso. */
  sequence: number[];
  /** Work prima di ciascun passo e work finale. */
  works: Vec[];
  /** Processi bloccati (non terminabili) se lo stato non è sicuro. */
  stuck: number[];
}

export interface SafetyOptions {
  /** Errore tipico: Need sostituito da Max. */
  useMax?: boolean;
  /** Errore tipico: non restituire le risorse a fine processo. */
  noRelease?: boolean;
}

export function safety(alloc: Mat, max: Mat, avail: Vec, opt: SafetyOptions = {}): SafetyResult {
  const need = opt.useMax ? max : needMatrix(max, alloc);
  const n = alloc.length;
  const done = new Array<boolean>(n).fill(false);
  let work = [...avail];
  const works: Vec[] = [];
  const sequence: number[] = [];
  for (;;) {
    const i = need.findIndex((row, p) => !done[p] && leq(row, work));
    if (i < 0) break;
    works.push(work);
    done[i] = true;
    sequence.push(i);
    if (!opt.noRelease) work = add(work, alloc[i]!);
  }
  works.push(work);
  const stuck = done.flatMap((d, p) => (d ? [] : [p]));
  return { safe: stuck.length === 0, sequence, works, stuck };
}

/** Vero se `seq` è una permutazione dei processi eseguibile fino in fondo. */
export function isSafeSequence(alloc: Mat, max: Mat, avail: Vec, seq: number[]): boolean {
  const n = alloc.length;
  if (seq.length !== n || new Set(seq).size !== n || seq.some((p) => p < 0 || p >= n)) return false;
  const need = needMatrix(max, alloc);
  let work = [...avail];
  for (const p of seq) {
    if (!leq(need[p]!, work)) return false;
    work = add(work, alloc[p]!);
  }
  return true;
}

export type RequestOutcome = 'granted' | 'exceeds-need' | 'exceeds-avail' | 'unsafe';

export interface RequestResult {
  outcome: RequestOutcome;
  /** Esito della verifica di sicurezza sullo stato ipotetico (se eseguita). */
  safety?: SafetyResult;
}

/** Richiesta `req` del processo `p`: controlla Need, Available e sicurezza dello stato risultante. */
export function bankerRequest(
  alloc: Mat,
  max: Mat,
  avail: Vec,
  p: number,
  req: Vec,
): RequestResult {
  const need = needMatrix(max, alloc);
  if (!leq(req, need[p]!)) return { outcome: 'exceeds-need' };
  if (!leq(req, avail)) return { outcome: 'exceeds-avail' };
  const alloc2 = alloc.map((row, i) => (i === p ? add(row, req) : row));
  const avail2 = avail.map((a, j) => a - req[j]!);
  const s = safety(alloc2, max, avail2);
  return { outcome: s.safe ? 'granted' : 'unsafe', safety: s };
}

// --- 3.5 Rilevamento -------------------------------------------------------------------------

export interface DetectOptions {
  /** Errore tipico: non restituire le risorse dei processi che terminano. */
  noRelease?: boolean;
}

export interface DetectResult {
  /** Processi in deadlock (non terminabili), in ordine crescente. */
  deadlocked: number[];
  /** Ordine in cui i processi terminano (indice più basso eseguibile a ogni passo). */
  order: number[];
}

/** Rilevamento multi-istanza: un processo senza risorse allocate è considerato già terminato. */
export function detectDeadlock(
  alloc: Mat,
  request: Mat,
  avail: Vec,
  opt: DetectOptions = {},
): DetectResult {
  const n = alloc.length;
  const done = alloc.map((row) => row.every((x) => x === 0));
  let work = [...avail];
  const order: number[] = [];
  for (;;) {
    const i = request.findIndex((row, p) => !done[p] && leq(row, work));
    if (i < 0) break;
    done[i] = true;
    order.push(i);
    if (!opt.noRelease) work = add(work, alloc[i]!);
  }
  const deadlocked = Array.from({ length: n }, (_, p) => p).filter((p) => !done[p]);
  return { deadlocked, order };
}

export interface RagGraph {
  /** `holder[r]` = processo che detiene la risorsa r (risorse a istanza singola) o null. */
  holder: (number | null)[];
  /** `requests[p]` = risorse richieste dal processo p. */
  requests: number[][];
}

/** Grafo di attesa: p → q se p richiede una risorsa detenuta da q. */
export function waitFor(g: RagGraph): number[][] {
  return g.requests.map((rs) => [
    ...new Set(
      rs.flatMap((r) => (g.holder[r] === null || g.holder[r] === undefined ? [] : [g.holder[r]!])),
    ),
  ]);
}

/** Processi che appartengono a un ciclo del grafo di attesa (= deadlock a istanza singola). */
export function ragCycleProcesses(g: RagGraph): number[] {
  const adj = waitFor(g);
  const n = adj.length;
  const out: number[] = [];
  for (let s = 0; s < n; s++) {
    const seen = new Set<number>();
    const stack = [...adj[s]!];
    while (stack.length > 0) {
      const u = stack.pop()!;
      if (u === s) {
        out.push(s);
        break;
      }
      if (seen.has(u)) continue;
      seen.add(u);
      stack.push(...adj[u]!);
    }
  }
  return out;
}

/** Processi che non possono terminare (in ciclo o in attesa di un processo in ciclo). */
export function ragBlocked(g: RagGraph): number[] {
  const adj = waitFor(g);
  const bad = new Set(ragCycleProcesses(g));
  let changed = true;
  while (changed) {
    changed = false;
    for (let p = 0; p < adj.length; p++)
      if (!bad.has(p) && adj[p]!.some((q) => bad.has(q))) {
        bad.add(p);
        changed = true;
      }
  }
  return [...bad].sort((a, b) => a - b);
}
