// Punteggio della prova scritta (docs/PRD.md §2): +2 / 0 / −1, voto 18 + 6·(S − T)/(96 − T).

import { EXAM } from '../../content/exam';

export type Outcome = 'correct' | 'wrong' | 'blank';
export type Grade = number | 'INS';

/** Punteggio grezzo S = 2·C − E. */
export function score(correct: number, wrong: number): number {
  return EXAM.points.correct * correct + EXAM.points.wrong * wrong;
}

/** Punteggio massimo con n domande (96 per 48). */
export function maxScore(questions: number = EXAM.questions): number {
  return EXAM.points.correct * questions;
}

/**
 * Voto (max 24) dato S su 96 e soglia T. `INS` se S < T.
 * Con S = T vale 18, con S = 96 vale 24.
 */
export function grade(s: number, threshold: number = EXAM.defaultThreshold): Grade {
  const max = maxScore();
  if (!(threshold < max)) throw new Error('La soglia deve essere minore del massimo');
  if (s < threshold) return 'INS';
  return EXAM.minGrade + ((EXAM.maxGrade - EXAM.minGrade) * (s - threshold)) / (max - threshold);
}

/**
 * Prova ridotta (DSA): S ottenuto su `questions` domande viene riproporzionato su 96
 * prima di applicare la formula del voto (stessa soglia T).
 */
export function rescaleScore(s: number, questions: number): number {
  if (questions <= 0) throw new Error('Numero di domande non valido');
  return (s * maxScore()) / maxScore(questions);
}

/** Durata della prova in ms, con eventuale tempo extra percentuale (DSA). */
export function examDurationMs(extraPercent = 0, minutes: number = EXAM.minutes): number {
  return Math.round(minutes * 60_000 * (1 + Math.max(0, extraPercent) / 100));
}

export interface ScoreSummary {
  correct: number;
  wrong: number;
  blank: number;
  total: number;
  /** S grezzo sulle domande effettive. */
  score: number;
  /** S riproporzionato su 96 (uguale a `score` con 48 domande). */
  scaledScore: number;
  grade: Grade;
  /** Voto arrotondato all'intero più vicino (null se INS). */
  roundedGrade: number | null;
  /** Percentuale di risposte corrette sul totale. */
  percent: number;
}

export function summarize(
  outcomes: readonly Outcome[],
  threshold: number = EXAM.defaultThreshold,
): ScoreSummary {
  const correct = outcomes.filter((o) => o === 'correct').length;
  const wrong = outcomes.filter((o) => o === 'wrong').length;
  const total = outcomes.length;
  const s = score(correct, wrong);
  const scaled = total === EXAM.questions || total === 0 ? s : rescaleScore(s, total);
  const g = grade(scaled, threshold);
  return {
    correct,
    wrong,
    blank: total - correct - wrong,
    total,
    score: s,
    scaledScore: scaled,
    grade: g,
    roundedGrade: g === 'INS' ? null : Math.round(g),
    percent: total === 0 ? 0 : (100 * correct) / total,
  };
}

/** Voto con 2 decimali e punto decimale (es. "21.33"), oppure "INS". */
export function formatGrade(g: Grade): string {
  return g === 'INS' ? 'INS' : g.toFixed(2);
}
