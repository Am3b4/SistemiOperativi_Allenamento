// Parametri della prova scritta, come nella simulazione del corso: 48 domande a 5 opzioni in 50
// minuti, 4 sezioni da 12. Modificabili qui senza toccare i motori.

import type { Difficulty } from '../src/engine/question';
import type { AreaId } from './topics';

export const EXAM = {
  questions: 48,
  minutes: 50,
  options: 5,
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
  /** Intervallo [min, max] di esercizi di calcolo (tipologie `G`). */
  generated: [number, number];
  /**
   * Generatori ammessi in prova e loro difficoltà: solo calcoli brevi, da svolgere in una o due
   * righe. Gli esercizi lunghi (MLFQ, Banchiere, tracce…) restano in Allenamento.
   */
  generators: Record<string, readonly Difficulty[]>;
}

/** Quote per area, nell'ordine in cui le domande compaiono nella prova. */
export const EXAM_QUOTAS: AreaQuota[] = [
  {
    area: 'fondamenti',
    lessons: ['1.1', '1.2', '1.3', '1.4'],
    questions: 12,
    generated: [1, 2],
    generators: {
      'arch.cpu': [1, 2],
      'arch.indirizzi': [1, 2],
      'arch.cache': [1, 2],
      'c.puntatori': [1, 2],
    },
  },
  {
    area: 'cpu',
    lessons: ['2.1', '2.2', '2.3'],
    questions: 7,
    generated: [1, 2],
    generators: {
      'sched.fcfs': [1],
      'sched.sjf': [1],
      'sched.srtf': [1],
      'sched.rr': [1],
      'sched2.lottery': [1],
      'sched2.stride': [1],
      'sched2.cfs': [1, 2],
    },
  },
  {
    area: 'memoria',
    lessons: ['2.4', '2.5', '2.6', '2.7'],
    questions: 5,
    generated: [1, 2],
    generators: {
      'pag.dimensioni': [1, 2],
      'pag.indirizzo': [1],
      'tlb.copertura': [1, 2],
      'tlb.multilivello': [1],
      'vm.eat': [1, 2],
    },
  },
  {
    area: 'persistenza',
    lessons: ['4.1', '4.2', '4.3', '4.4', '4.5', '4.5b'],
    questions: 12,
    generated: [2, 3],
    generators: {
      'io.costi': [1, 2],
      'disk.tempo': [1, 2],
      'ssd.calcoli': [1, 2, 3],
      'fsi.inode': [1, 2],
      'fsi.limiti': [1, 2],
    },
  },
  {
    area: 'concorrenza',
    lessons: ['3.1', '3.2', '3.3', '3.4', '3.5'],
    questions: 12,
    generated: [1, 1],
    generators: { 'sem.valore': [1, 2] },
  },
];

export interface ExamSection {
  title: string;
  areas: AreaId[];
}

/** Le 4 sezioni della prova (12 domande ciascuna), nell'ordine del compito. */
export const EXAM_SECTIONS: ExamSection[] = [
  { title: 'Fondamenti', areas: ['fondamenti'] },
  { title: 'Virtualizzazione', areas: ['cpu', 'memoria'] },
  { title: 'Persistenza', areas: ['persistenza'] },
  { title: 'Concorrenza', areas: ['concorrenza'] },
];

/** Indice della sezione d'esame di un'area (-1 se l'area è fuori prova). */
export const sectionOfArea = (area: AreaId | undefined): number =>
  EXAM_SECTIONS.findIndex((s) => !!area && s.areas.includes(area));
