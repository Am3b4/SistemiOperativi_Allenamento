// Preferenze locali leggere (senza dipendenze dai generatori): impostazioni della Simulazione
// (`so-exam`) e data d'appello (`so-appello`). Usate da Simulazione, Statistiche e Home.

import { DSA_DEFAULTS, EXAM } from '../../content/exam';

export type DsaMode = 'nessuna' | 'tempo' | 'ridotta';

export interface ExamPrefs {
  threshold: number;
  dsa: DsaMode;
  extraPercent: number;
}

export const DEFAULT_PREFS: ExamPrefs = {
  threshold: EXAM.defaultThreshold,
  dsa: 'nessuna',
  extraPercent: DSA_DEFAULTS.extraTimePercent,
};

const clampInt = (x: unknown, min: number, max: number, def: number) => {
  const n = typeof x === 'number' ? x : Number(x);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : def;
};

/** Normalizza preferenze lette da storage o dal form (valori fuori intervallo → limiti). */
export function cleanPrefs(x: unknown): ExamPrefs {
  const p = (x && typeof x === 'object' ? x : {}) as Partial<Record<keyof ExamPrefs, unknown>>;
  const dsa = p.dsa === 'tempo' || p.dsa === 'ridotta' ? p.dsa : 'nessuna';
  return {
    // T < 96 (con T = 96 il voto non è definito).
    threshold: clampInt(
      p.threshold,
      0,
      EXAM.points.correct * EXAM.questions - 1,
      EXAM.defaultThreshold,
    ),
    dsa,
    extraPercent: clampInt(p.extraPercent, 0, 100, DSA_DEFAULTS.extraTimePercent),
  };
}

export const PREFS_KEY = 'so-exam';
export const EXAM_DATE_KEY = 'so-appello';
export const LAST_EXPORT_KEY = 'so-last-export';

export function loadPrefs(): ExamPrefs {
  try {
    return cleanPrefs(JSON.parse(localStorage.getItem(PREFS_KEY) ?? 'null'));
  } catch {
    return DEFAULT_PREFS;
  }
}

export function savePrefs(p: ExamPrefs) {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(p));
  } catch {
    /* storage non disponibile: si usa il valore in memoria */
  }
}

/** Data d'appello 'AAAA-MM-GG' ('' se non impostata). */
export function loadExamDate(): string {
  try {
    const v = localStorage.getItem(EXAM_DATE_KEY) ?? '';
    return /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : '';
  } catch {
    return '';
  }
}

export function saveExamDate(iso: string) {
  try {
    if (iso) localStorage.setItem(EXAM_DATE_KEY, iso);
    else localStorage.removeItem(EXAM_DATE_KEY);
  } catch {
    /* storage non disponibile */
  }
}

/** Istante ISO dell'ultimo backup esportato (`null` se mai esportato). */
export function loadLastExport(): string | null {
  try {
    const v = localStorage.getItem(LAST_EXPORT_KEY);
    return v && !Number.isNaN(Date.parse(v)) ? v : null;
  } catch {
    return null;
  }
}

export function saveLastExport(iso: string) {
  try {
    if (iso) localStorage.setItem(LAST_EXPORT_KEY, iso);
    else localStorage.removeItem(LAST_EXPORT_KEY);
  } catch {
    /* storage non disponibile */
  }
}
