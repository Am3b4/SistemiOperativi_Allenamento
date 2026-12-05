// Logica pura della pagina Simulazione: impostazioni, materializzazione dei quesiti, timer, link.

import { DSA_DEFAULTS, EXAM } from '../../content/exam';
import type { ExamEntry, ExamSettings } from '../engine/exam';
import { buildQuestion, type BankItem, type Question } from '../engine/question';
import { fromGenId } from '../generators';
import type { ExamPrefs } from './prefs';

export { cleanPrefs, DEFAULT_PREFS, type DsaMode, type ExamPrefs } from './prefs';

/** Impostazioni della prova. La prova condivisa ha sempre 48 domande (solo tempo extra DSA). */
export function settingsFromPrefs(p: ExamPrefs, shared: boolean): ExamSettings {
  const reduced = p.dsa === 'ridotta' && !shared;
  return {
    threshold: p.threshold,
    extraPercent: p.dsa === 'tempo' ? p.extraPercent : 0,
    size: reduced ? DSA_DEFAULTS.reducedQuestions : EXAM.questions,
    shared,
  };
}

/** Quesito mostrato per una voce della prova (null se l'item non esiste più). */
export function materialize(
  entry: ExamEntry,
  bankById: ReadonlyMap<string, BankItem>,
): Question | null {
  if (entry.id.startsWith('gen:')) return fromGenId(entry.id);
  const item = bankById.get(entry.id);
  return item ? buildQuestion(item, entry.seed) : null;
}

/** "mm:ss" (arrotondato per eccesso al secondo). */
export function formatClock(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/** Durata leggibile: "1 min 05 s" / "42 s". */
export function formatDuration(ms: number): string {
  const total = Math.max(0, Math.round(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return m > 0 ? `${m} min ${String(s).padStart(2, '0')} s` : `${s} s`;
}

const MARKS = [
  { ms: 5 * 60_000, text: 'Mancano 5 minuti alla consegna.' },
  { ms: 60_000, text: 'Manca 1 minuto alla consegna.' },
];

/** Annuncio da leggere quando il tempo residuo attraversa 5' o 1' (altrimenti null). */
export function timerAnnouncement(prevMs: number, nowMs: number): string | null {
  for (const m of MARKS) if (prevMs > m.ms && nowMs <= m.ms) return m.text;
  return null;
}

/** Seed di una prova condivisa dal parametro di rotta (intero 0..2^32−1). */
export function parseSharedSeed(param: string | undefined): number | null {
  if (!param || !/^\d{1,10}$/.test(param)) return null;
  const n = Number(param);
  return n <= 0xffffffff ? n : null;
}

export const sharedHash = (seed: number) => `#/simulazione/condivisa/${seed >>> 0}`;
