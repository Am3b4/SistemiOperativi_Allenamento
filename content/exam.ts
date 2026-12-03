// Parametri della prova scritta (docs/PRD.md §2 e §6). Modificabili qui senza toccare i motori.

import type { AreaId } from './topics';

export const EXAM = {
  questions: 48,
  minutes: 30,
  options: 4,
  points: { correct: 2, blank: 0, wrong: -1 },
  /** Soglia di sufficienza di default (configurabile in Impostazioni). */
  defaultThreshold: 42,
  minGrade: 18,
  maxGrade: 24,
  /** Massimo numero di quesiti della stessa tipologia generatore in una prova. */
  maxPerGeneratorKind: 2,
} as const;

/** Modalità DSA (regole reali da confermare col docente). */
export const DSA_DEFAULTS = {
  extraTimePercent: 30,
  /** Numero di domande se si sceglie la prova ridotta. */
  reducedQuestions: 36,
} as const;

export interface AreaQuota {
  area: AreaId;
  lessons: string[];
  questions: number;
  /** Intervallo [min, max] di esercizi generati (tipologie `G`). */
  generated: [number, number];
}

export const EXAM_QUOTAS: AreaQuota[] = [
  {
    area: 'fondamenti',
    lessons: ['1.1', '1.2', '1.3', '1.4'],
    questions: 6,
    generated: [1, 2],
  },
  { area: 'cpu', lessons: ['2.1', '2.2', '2.3'], questions: 11, generated: [6, 7] },
  { area: 'memoria', lessons: ['2.4', '2.5', '2.6', '2.7'], questions: 13, generated: [7, 8] },
  {
    area: 'concorrenza',
    lessons: ['3.1', '3.2', '3.3', '3.4', '3.5'],
    questions: 9,
    generated: [2, 3],
  },
  {
    area: 'persistenza',
    lessons: ['4.1', '4.2', '4.3', '4.4', '4.5', '4.5b'],
    questions: 9,
    generated: [4, 5],
  },
];
