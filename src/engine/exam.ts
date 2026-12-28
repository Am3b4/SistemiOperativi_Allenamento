// Simulazione d'esame: composizione deterministica da seed, stato della sessione
// serializzabile (ripresa dopo chiusura pagina), consegna e punteggio per area. Modulo puro.

import { EXAM, EXAM_QUOTAS, type AreaQuota } from '../../content/exam';
import { KINDS, kindById } from '../../content/kinds';
import { LESSONS, type AreaId } from '../../content/topics';
import type { BankItem, Question } from './question';
import { rng, type Rng } from './rng';
import { maxScore, score, summarize, type Outcome, type ScoreSummary } from './scoring';

// ---------------------------------------------------------------------------------------------
// Composizione
// ---------------------------------------------------------------------------------------------

/** Contenuti disponibili per comporre la prova. */
export interface ExamAvailability {
  bank: readonly BankItem[];
  hasGenerator: (kind: string) => boolean;
}

/**
 * Voce della prova. Banca: `id` = 'b:…', `seed` = seed dell'ordine delle opzioni.
 * Generato: `id` = 'gen:<kind>:<seed>:<d>' e `seed` = seed del generatore.
 */
export interface ExamEntry {
  id: string;
  seed: number;
}

export interface ExamPaper {
  seed: number;
  entries: ExamEntry[];
}

export interface AreaPlan {
  area: AreaId;
  theory: number;
  generated: number;
}

interface AreaContent {
  quota: AreaQuota;
  /** Item di banca per tipologia (ordinati per id). */
  theory: Map<string, BankItem[]>;
  theoryCount: number;
  genKinds: string[];
}

const MAX_SEED = 0xffffffff;
const LESSON_INDEX = new Map(LESSONS.map((l, i) => [l.id, i]));

function areaContents(av: ExamAvailability, quotas: readonly AreaQuota[]): AreaContent[] {
  const sortedBank = [...av.bank].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  return quotas.map((quota) => {
    const theory = new Map<string, BankItem[]>();
    for (const item of sortedBank) {
      const k = kindById(item.kind);
      if (!k || k.examArea !== quota.area || k.mode !== 'teoria') continue;
      const list = theory.get(item.kind) ?? [];
      list.push(item);
      theory.set(item.kind, list);
    }
    const genKinds = KINDS.filter(
      (k) => k.examArea === quota.area && !!quota.generators[k.id] && av.hasGenerator(k.id),
    ).map((k) => k.id);
    const theoryCount = [...theory.values()].reduce((a, l) => a + l.length, 0);
    return { quota, theory, theoryCount, genKinds };
  });
}

const genCapacity = (c: AreaContent) => c.genKinds.length * EXAM.maxPerGeneratorKind;
const capacity = (c: AreaContent) => c.theoryCount + genCapacity(c);

/** Ripartizione intera di `total` proporzionale a `weights` (resti più grandi, pari → ordine). */
export function apportion(weights: readonly number[], total: number): number[] {
  const sum = weights.reduce((a, b) => a + b, 0);
  if (sum <= 0) return weights.map(() => 0);
  const raw = weights.map((w) => (w * total) / sum);
  const out = raw.map(Math.floor);
  let left = total - out.reduce((a, b) => a + b, 0);
  const order = raw
    .map((x, i) => ({ i, rem: x - Math.floor(x) }))
    .sort((a, b) => (Math.abs(b.rem - a.rem) > 1e-9 ? b.rem - a.rem : a.i - b.i));
  for (const { i } of order) {
    if (left <= 0) break;
    out[i]! += 1;
    left -= 1;
  }
  return out;
}

/**
 * Quante domande di teoria e quanti esercizi per area. Le aree senza contenuti (fasi future) non
 * partecipano: le loro quote si ridistribuiscono in proporzione sulle altre.
 */
function planAreas(r: Rng, contents: readonly AreaContent[], size: number): AreaPlan[] {
  const usable = contents.filter((c) => capacity(c) > 0);
  const totalCap = usable.reduce((a, c) => a + capacity(c), 0);
  if (totalCap < size) {
    throw new Error(`Contenuti insufficienti per una prova da ${size} domande (${totalCap})`);
  }
  const targets = apportion(
    usable.map((c) => c.quota.questions),
    size,
  );
  const plans = usable.map((c, i) => {
    const target = targets[i]!;
    const f = target / c.quota.questions;
    const [gMin, gMax] = c.quota.generated.map((x) => Math.round(x * f)) as [number, number];
    let generated = Math.min(r.int(gMin, Math.max(gMin, gMax)), genCapacity(c), target);
    let theory = target - generated;
    if (theory > c.theoryCount) {
      theory = c.theoryCount;
      generated = Math.min(genCapacity(c), target - theory);
    }
    return { area: c.quota.area, theory, generated };
  });
  // Eventuale deficit (area con pochi contenuti): si colma dove c'è spazio, in ordine di area.
  let deficit = size - plans.reduce((a, p) => a + p.theory + p.generated, 0);
  while (deficit > 0) {
    let progressed = false;
    for (let i = 0; i < plans.length && deficit > 0; i++) {
      const p = plans[i]!;
      const c = usable[i]!;
      if (p.theory < c.theoryCount) p.theory += 1;
      else if (p.generated < genCapacity(c)) p.generated += 1;
      else continue;
      deficit -= 1;
      progressed = true;
    }
    if (!progressed) break;
  }
  return plans;
}

/** Prende `n` elementi alternando i gruppi (ordine dei gruppi e degli elementi casuale). */
function roundRobin<T>(r: Rng, groups: readonly (readonly T[])[], n: number, perGroup = Infinity) {
  const queues = r.shuffle(groups.map((g) => r.shuffle(g)));
  const out: T[] = [];
  for (let round = 0; round < perGroup && out.length < n; round++) {
    let any = false;
    for (const q of queues) {
      if (out.length >= n) break;
      const x = q[round];
      if (x === undefined) continue;
      out.push(x);
      any = true;
    }
    if (!any) break;
  }
  return out;
}

/** Piano per area della prova (utile per test e anteprima). */
export function examPlan(
  seed: number,
  av: ExamAvailability,
  size: number = EXAM.questions,
  quotas: readonly AreaQuota[] = EXAM_QUOTAS,
): AreaPlan[] {
  return planAreas(rng(seed >>> 0), areaContents(av, quotas), size);
}

/**
 * Compone la prova dal seed: stesso seed e stessi contenuti ⇒ stessa prova (id e ordine opzioni).
 * Nessun duplicato; al massimo `EXAM.maxPerGeneratorKind` esercizi per tipologia generatore.
 * Le domande sono ordinate per sezione d'esame (ordine delle quote) e, dentro, per lezione.
 */
export function composeExam(
  seed: number,
  av: ExamAvailability,
  size: number = EXAM.questions,
  quotas: readonly AreaQuota[] = EXAM_QUOTAS,
): ExamPaper {
  const r = rng(seed >>> 0);
  const contents = areaContents(av, quotas);
  const plans = planAreas(r, contents, size);
  const used = new Set<string>();
  const picked: { entry: ExamEntry; area: number; lesson: number; key: number }[] = [];
  const add = (id: string, entrySeed: number, kind: string) => {
    const k = kindById(kind)!;
    used.add(id);
    picked.push({
      entry: { id, seed: entrySeed },
      area: quotas.findIndex((q) => q.area === k.examArea),
      lesson: LESSON_INDEX.get(k.lesson) ?? 99,
      key: r.next(),
    });
  };

  for (const plan of plans) {
    const c = contents.find((x) => x.quota.area === plan.area)!;
    for (const item of roundRobin(r, [...c.theory.values()], plan.theory)) {
      add(item.id, r.int(0, MAX_SEED), item.kind);
    }
    const kinds = roundRobin(
      r,
      c.genKinds.map((k) => Array<string>(EXAM.maxPerGeneratorKind).fill(k)),
      plan.generated,
    );
    for (const kind of kinds) {
      let s: number;
      let id: string;
      const d = r.pick(c.quota.generators[kind]!);
      do {
        s = r.int(0, MAX_SEED);
        id = `gen:${kind}:${s}:${d}`;
      } while (used.has(id));
      add(id, s, kind);
    }
  }
  picked.sort((a, b) => a.area - b.area || a.lesson - b.lesson || a.key - b.key);
  return { seed: seed >>> 0, entries: picked.map((p) => p.entry) };
}

/** Tipologia di una voce (da id di banca o di generato). */
export function entryKind(id: string, bankById: ReadonlyMap<string, BankItem>): string | undefined {
  if (id.startsWith('gen:')) return id.split(':')[1];
  return bankById.get(id)?.kind;
}

// ---------------------------------------------------------------------------------------------
// Sessione
// ---------------------------------------------------------------------------------------------

/** 2 = prova da 50 minuti con 5 opzioni (le sessioni della versione 1 non sono riprendibili). */
export const SESSION_VERSION = 2;

export interface ExamSettings {
  threshold: number;
  /** Tempo extra DSA in percentuale (0 = nessuno). */
  extraPercent: number;
  /** Numero di domande (48, oppure ridotto per DSA). */
  size: number;
  /** Prova condivisa via URL. */
  shared: boolean;
}

export interface ExamSession {
  v: typeof SESSION_VERSION;
  seed: number;
  settings: ExamSettings;
  entries: ExamEntry[];
  /** Opzione scelta (indice nell'ordine mostrato) o null. */
  answers: (number | null)[];
  flagged: boolean[];
  /** Tempo trascorso su ciascuna domanda (ms). */
  timeMs: number[];
  current: number;
  startedAt: number;
  durationMs: number;
  /** Istante in cui si è entrati nella domanda corrente. */
  enteredAt: number;
  submittedAt: number | null;
  autoSubmitted: boolean;
}

export function createSession(paper: ExamPaper, settings: ExamSettings, now: number): ExamSession {
  const n = paper.entries.length;
  return {
    v: SESSION_VERSION,
    seed: paper.seed,
    settings,
    entries: paper.entries,
    answers: Array<number | null>(n).fill(null),
    flagged: Array<boolean>(n).fill(false),
    timeMs: Array<number>(n).fill(0),
    current: 0,
    startedAt: now,
    durationMs: Math.round(EXAM.minutes * 60_000 * (1 + Math.max(0, settings.extraPercent) / 100)),
    enteredAt: now,
    submittedAt: null,
    autoSubmitted: false,
  };
}

export const deadline = (s: ExamSession) => s.startedAt + s.durationMs;

/** Tempo residuo in ms (0 se scaduto o consegnata). */
export function remainingMs(s: ExamSession, now: number): number {
  if (s.submittedAt !== null) return Math.max(0, deadline(s) - s.submittedAt);
  return Math.max(0, deadline(s) - now);
}

export const isSubmitted = (s: ExamSession) => s.submittedAt !== null;
export const isExpired = (s: ExamSession, now: number) => !isSubmitted(s) && now >= deadline(s);

function accrue(s: ExamSession, now: number): ExamSession {
  const until = Math.min(now, deadline(s));
  const dt = Math.max(0, until - s.enteredAt);
  const timeMs = [...s.timeMs];
  timeMs[s.current] = (timeMs[s.current] ?? 0) + dt;
  return { ...s, timeMs, enteredAt: now };
}

function editable(s: ExamSession, now: number): boolean {
  return !isSubmitted(s) && !isExpired(s, now);
}

export function goTo(s: ExamSession, index: number, now: number): ExamSession {
  if (index < 0 || index >= s.entries.length || index === s.current) return s;
  if (isSubmitted(s)) return { ...s, current: index };
  return { ...accrue(s, now), current: index };
}

/** Imposta (o, con `null` o la stessa opzione, toglie) la risposta alla domanda corrente. */
export function answer(s: ExamSession, option: number | null, now: number): ExamSession {
  if (!editable(s, now)) return s;
  if (option !== null && (option < 0 || option >= EXAM.options)) return s;
  const answers = [...s.answers];
  answers[s.current] = answers[s.current] === option ? null : option;
  return { ...s, answers };
}

export function toggleFlag(s: ExamSession, now: number): ExamSession {
  if (!editable(s, now)) return s;
  const flagged = [...s.flagged];
  flagged[s.current] = !flagged[s.current];
  return { ...s, flagged };
}

/** Consegna (manuale o automatica a tempo scaduto). Idempotente. */
export function submit(s: ExamSession, now: number, auto = false): ExamSession {
  if (isSubmitted(s)) return s;
  const at = Math.min(now, deadline(s));
  return { ...accrue(s, at), submittedAt: at, autoSubmitted: auto };
}

/** Alla riapertura della pagina: consegna se il tempo è scaduto, altrimenti riparte il cronometro della domanda. */
export function resume(s: ExamSession, now: number): ExamSession {
  if (isSubmitted(s)) return s;
  if (now >= deadline(s)) return submit(s, now, true);
  // Il tempo a pagina chiusa scorre per la prova ma non viene attribuito alla domanda corrente.
  return { ...s, enteredAt: now };
}

export type BoardState = 'risposta' | 'vuota';
export interface BoardCell {
  index: number;
  state: BoardState;
  flagged: boolean;
}

export function board(s: ExamSession): BoardCell[] {
  return s.entries.map((_, i) => ({
    index: i,
    state: s.answers[i] === null ? 'vuota' : 'risposta',
    flagged: s.flagged[i] ?? false,
  }));
}

/** Prossima domanda non risposta dopo `from` (ciclica), o -1. */
export function nextUnanswered(s: ExamSession, from = s.current): number {
  const n = s.entries.length;
  for (let k = 1; k <= n; k++) {
    const i = (from + k) % n;
    if (s.answers[i] === null) return i;
  }
  return -1;
}

// ---------------------------------------------------------------------------------------------
// Validazione (ripresa da storage)
// ---------------------------------------------------------------------------------------------

const isInt = (x: unknown): x is number => typeof x === 'number' && Number.isSafeInteger(x);

/** Controlla che un oggetto letto da storage sia una sessione valida (altrimenti va scartato). */
export function isExamSession(x: unknown): x is ExamSession {
  if (!x || typeof x !== 'object') return false;
  const s = x as Partial<ExamSession>;
  const n = Array.isArray(s.entries) ? s.entries.length : -1;
  const st = s.settings as Partial<ExamSettings> | undefined;
  return (
    s.v === SESSION_VERSION &&
    isInt(s.seed) &&
    n > 0 &&
    s.entries!.every((e) => !!e && typeof e.id === 'string' && e.id.length > 0 && isInt(e.seed)) &&
    Array.isArray(s.answers) &&
    s.answers.length === n &&
    s.answers.every((a) => a === null || (isInt(a) && a >= 0 && a < EXAM.options)) &&
    Array.isArray(s.flagged) &&
    s.flagged.length === n &&
    s.flagged.every((f) => typeof f === 'boolean') &&
    Array.isArray(s.timeMs) &&
    s.timeMs.length === n &&
    s.timeMs.every((t) => typeof t === 'number' && Number.isFinite(t) && t >= 0) &&
    isInt(s.current) &&
    s.current >= 0 &&
    s.current < n &&
    isInt(s.startedAt) &&
    isInt(s.durationMs) &&
    s.durationMs > 0 &&
    isInt(s.enteredAt) &&
    (s.submittedAt === null || isInt(s.submittedAt)) &&
    typeof s.autoSubmitted === 'boolean' &&
    !!st &&
    isInt(st.threshold) &&
    st.threshold >= 0 &&
    st.threshold < maxScore() &&
    isInt(st.size) &&
    typeof st.extraPercent === 'number' &&
    typeof st.shared === 'boolean'
  );
}

// ---------------------------------------------------------------------------------------------
// Correzione
// ---------------------------------------------------------------------------------------------

export function outcomeOf(q: Pick<Question, 'correct'>, chosen: number | null): Outcome {
  if (chosen === null) return 'blank';
  return chosen === q.correct ? 'correct' : 'wrong';
}

export interface AreaScore {
  area: AreaId;
  questions: number;
  correct: number;
  wrong: number;
  blank: number;
  /** S parziale (2·C − E) e massimo dell'area. */
  score: number;
  max: number;
}

export interface ExamResult {
  outcomes: Outcome[];
  summary: ScoreSummary;
  areas: AreaScore[];
}

/** Correzione: `questions[i]` è il quesito materializzato della voce `i`. */
export function gradeSession(s: ExamSession, questions: readonly Question[]): ExamResult {
  if (questions.length !== s.entries.length) throw new Error('Quesiti e voci non corrispondono');
  const outcomes = questions.map((q, i) => outcomeOf(q, s.answers[i] ?? null));
  const byArea = new Map<AreaId, AreaScore>();
  questions.forEach((q, i) => {
    const area = kindById(q.kind)?.examArea;
    if (!area) return;
    const a = byArea.get(area) ?? {
      area,
      questions: 0,
      correct: 0,
      wrong: 0,
      blank: 0,
      score: 0,
      max: 0,
    };
    a.questions += 1;
    a[outcomes[i]!] += 1;
    a.score = score(a.correct, a.wrong);
    a.max = a.questions * EXAM.points.correct;
    byArea.set(area, a);
  });
  const order = EXAM_QUOTAS.map((x) => x.area as AreaId);
  const areas = [...byArea.values()].sort(
    (a, b) => (order.indexOf(a.area) + 1 || 99) - (order.indexOf(b.area) + 1 || 99),
  );
  return { outcomes, summary: summarize(outcomes, s.settings.threshold), areas };
}
