// Statistiche (funzioni pure sui tentativi) e lettura dello storico Simulazioni.

import { EXAM, EXAM_QUOTAS } from '../../content/exam';
import { kindById } from '../../content/kinds';
import type { AreaId } from '../../content/topics';
import { grade, type Grade } from '../engine/scoring';
import { statsBy, type Attempt, type KindStats } from './attempts';
import { getStore, type LocalStore } from './kv';
import { dayIndex } from './review';

export { statsBy, type KindStats };

/** Tentativi minimi perché un'area (o una tipologia) abbia una stima propria. */
export const MIN_ATTEMPTS = 5;
/** Per la prontezza si usano gli ultimi N tentativi di ogni area. */
export const READINESS_WINDOW = 40;
export const HEATMAP_DAYS = 120;

const points = (correct: number, wrong: number) =>
  correct * EXAM.points.correct + wrong * EXAM.points.wrong;

export interface AreaEstimate {
  area: AreaId;
  /** Domande dell'area nella prova da 48. */
  quota: number;
  /** Tentativi usati per la stima. */
  attempts: number;
  /** Punti medi per domanda (−1…2); null se l'area ha meno di MIN_ATTEMPTS tentativi. */
  perQuestion: number | null;
}

export interface Readiness {
  /** S stimato su una prova da 48 domande (1 decimale). */
  score: number;
  threshold: number;
  grade: Grade;
  areas: AreaEstimate[];
  /** Aree con dati propri (le altre usano la media generale). */
  covered: number;
}

/**
 * Prontezza: S atteso su una prova da 48 = Σ quota_area · punti medi per domanda nell'area,
 * calcolati sugli ultimi READINESS_WINDOW tentativi (le aree con pochi dati usano la media di tutti
 * i tentativi recenti). Null se non c'è alcun dato.
 */
export function readiness(
  attempts: readonly Attempt[],
  threshold: number = EXAM.defaultThreshold,
): Readiness | null {
  const byArea = new Map<AreaId, Attempt[]>();
  for (const a of attempts) {
    const area = kindById(a.kind)?.examArea;
    // Le aree fuori prova (Parte 5) non entrano nella stima.
    if (!area || !EXAM_QUOTAS.some((q) => q.area === area)) continue;
    const list = byArea.get(area) ?? [];
    list.push(a);
    byArea.set(area, list);
  }
  const recent = (list: readonly Attempt[]) =>
    [...list].sort((x, y) => x.ts - y.ts).slice(-READINESS_WINDOW);
  const ppq = (list: readonly Attempt[]) => {
    const c = list.filter((a) => a.outcome === 'correct').length;
    const w = list.filter((a) => a.outcome === 'wrong').length;
    return points(c, w) / list.length;
  };
  const pool = [...byArea.values()].flatMap(recent);
  if (pool.length === 0) return null;
  const overall = ppq(pool);
  const areas: AreaEstimate[] = EXAM_QUOTAS.map((q) => {
    const list = recent(byArea.get(q.area) ?? []);
    return {
      area: q.area,
      quota: q.questions,
      attempts: list.length,
      perQuestion: list.length >= MIN_ATTEMPTS ? ppq(list) : null,
    };
  });
  const total = areas.reduce((s, a) => s + a.quota * (a.perQuestion ?? overall), 0);
  const score = Math.round(total * 10) / 10;
  return {
    score,
    threshold,
    grade: grade(score, threshold),
    areas,
    covered: areas.filter((a) => a.perQuestion !== null).length,
  };
}

export interface WeakKind {
  kind: string;
  stats: KindStats;
}

/**
 * Tipologie più deboli: almeno `min` tentativi, accuratezza crescente (a parità, più tentativi
 * prima, poi id). `allowed` limita alle tipologie disponibili.
 */
export function weakestKinds(
  attempts: readonly Attempt[],
  n = 3,
  min = MIN_ATTEMPTS,
  allowed?: (kind: string) => boolean,
): WeakKind[] {
  return [...statsBy(attempts, (a) => a.kind)]
    .filter(([k, s]) => s.attempts >= min && (!allowed || allowed(k)))
    .map(([kind, stats]) => ({ kind, stats }))
    .sort(
      (x, y) =>
        x.stats.accuracy - y.stats.accuracy ||
        y.stats.attempts - x.stats.attempts ||
        (x.kind < y.kind ? -1 : 1),
    )
    .slice(0, n);
}

export interface HeatCell {
  day: number;
  count: number;
  correct: number;
}

/** Attività degli ultimi `days` giorni (dal più vecchio a oggi). */
export function heatmap(
  attempts: readonly Attempt[],
  today: number,
  days = HEATMAP_DAYS,
): HeatCell[] {
  const first = today - days + 1;
  const cells: HeatCell[] = Array.from({ length: days }, (_, i) => ({
    day: first + i,
    count: 0,
    correct: 0,
  }));
  for (const a of attempts) {
    const d = dayIndex(a.ts);
    const cell = cells[d - first];
    if (!cell) continue;
    cell.count++;
    if (a.outcome === 'correct') cell.correct++;
  }
  return cells;
}

/** Livello di intensità 0–4 per la heatmap. */
export function heatLevel(count: number): 0 | 1 | 2 | 3 | 4 {
  if (count <= 0) return 0;
  if (count < 10) return 1;
  if (count < 25) return 2;
  if (count < 50) return 3;
  return 4;
}

/** Giorni consecutivi di attività fino a oggi (o fino a ieri, se oggi non si è ancora studiato). */
export function streak(cells: readonly HeatCell[]): number {
  let i = cells.length - 1;
  if (i >= 0 && cells[i]!.count === 0) i--;
  let n = 0;
  while (i >= 0 && cells[i]!.count > 0) {
    n++;
    i--;
  }
  return n;
}

/** Data 'AAAA-MM-GG' valida ⇒ indice di giorno locale, altrimenti null. */
export function parseDate(iso: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const date = new Date(y, mo - 1, d, 12);
  if (date.getFullYear() !== y || date.getMonth() !== mo - 1 || date.getDate() !== d) return null;
  return dayIndex(date.getTime());
}

/** Giorni mancanti alla data d'appello (negativo se passata), null se la data non è valida. */
export function daysUntil(iso: string, today: number): number | null {
  const d = parseDate(iso);
  return d === null ? null : d - today;
}

export function countdownText(days: number): string {
  if (days < 0) return 'L’appello impostato è già passato';
  if (days === 0) return 'L’appello è oggi: in bocca al lupo!';
  if (days === 1) return 'Manca 1 giorno all’appello';
  return `Mancano ${days} giorni all’appello`;
}

// ---------------------------------------------------------------------------------- storico prove

export interface ExamRecord {
  key?: string;
  ts: number;
  seed: number;
  score: number;
  scaledScore: number;
  grade: Grade;
  correct: number;
  wrong: number;
  blank: number;
  total: number;
  autoSubmitted: boolean;
  settings: { threshold: number; shared: boolean; size: number; extraPercent: number };
}

export function isExamRecord(x: unknown): x is ExamRecord {
  if (!x || typeof x !== 'object') return false;
  const r = x as Record<string, unknown>;
  const st = r.settings as Record<string, unknown> | undefined;
  return (
    typeof r.ts === 'number' &&
    typeof r.seed === 'number' &&
    typeof r.score === 'number' &&
    typeof r.scaledScore === 'number' &&
    (typeof r.grade === 'number' || r.grade === 'INS') &&
    typeof r.correct === 'number' &&
    typeof r.wrong === 'number' &&
    typeof r.blank === 'number' &&
    typeof r.total === 'number' &&
    !!st &&
    typeof st.threshold === 'number'
  );
}

/** Prove consegnate, dalla più recente. */
export async function listExamHistory(store?: LocalStore): Promise<ExamRecord[]> {
  const s = store ?? (await getStore());
  const rows = await s.entries('exams');
  return rows
    .filter(([k, v]) => k.startsWith('h-') && isExamRecord(v))
    .map(([k, v]) => ({ ...(v as ExamRecord), key: k }))
    .sort((a, b) => b.ts - a.ts);
}

/** Elimina una singola simulazione dallo storico (`h-*`). */
export async function deleteExamRecord(key: string, store?: LocalStore): Promise<void> {
  if (!key.startsWith('h-')) return;
  const s = store ?? (await getStore());
  await s.del('exams', key);
}

/** Azzera tentativi e storico delle simulazioni, lasciando intatti Ripasso e prova in corso. */
export async function clearStudyStats(store?: LocalStore): Promise<void> {
  const s = store ?? (await getStore());
  await s.clear('attempts');
  const rows = await s.entries('exams');
  for (const [k] of rows) {
    if (k.startsWith('h-')) await s.del('exams', k);
  }
}

/** Svuota tutte le carte del ripasso spaziato Leitner. */
export async function clearReviewCards(store?: LocalStore): Promise<void> {
  const s = store ?? (await getStore());
  await s.clear('review');
}

/** Azzera tutto il database locale e i progressi in localStorage (mantiene tema, A11y e preferenze esame). */
export async function clearAllProgress(
  store?: LocalStore,
  ls: Pick<Storage, 'removeItem'> | null = typeof localStorage !== 'undefined'
    ? localStorage
    : null,
): Promise<void> {
  const s = store ?? (await getStore());
  await s.clearAll();
  if (!ls) return;
  try {
    ls.removeItem('so-bookmarks');
    ls.removeItem('so-appello');
    ls.removeItem('so-last-export');
  } catch {
    /* storage non disponibile */
  }
}

/** True se ci sono almeno 10 risposte e l'ultimo backup manca o ha più di 14 giorni. */
export function backupDue(
  attemptCount: number,
  lastExportAt: string | null | undefined,
  now = Date.now(),
): boolean {
  if (attemptCount < 10) return false;
  if (!lastExportAt) return true;
  const t = Date.parse(lastExportAt);
  return Number.isNaN(t) || now - t > 14 * 86_400_000;
}

/** Media di S (riproporzionato su 96) delle ultime `n` prove, null se nessuna. */
export function recentExamAverage(history: readonly ExamRecord[], n = 3): number | null {
  const last = history.slice(0, n);
  if (last.length === 0) return null;
  return Math.round((10 * last.reduce((s, r) => s + r.scaledScore, 0)) / last.length) / 10;
}
