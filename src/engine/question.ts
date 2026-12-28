// Schema unico dei quesiti (docs/PRD.md §5): banca statica e generatori producono `QuestionData`,
// `buildQuestion` lo trasforma in un `Question` con opzioni mescolate in modo deterministico.

import { kindById, type KindId } from '../../content/kinds';
import { rng, type Rng } from './rng';

export type Difficulty = 1 | 2 | 3;
export const DIFFICULTIES: Difficulty[] = [1, 2, 3];

/** Opzioni sbagliate per quesito: con la risposta fanno le 5 opzioni (A–E) dell'esame. */
export const DISTRACTORS = 4;
export type Distractors = [string, string, string, string];
/** Perché ciascun distrattore è sbagliato (stesso ordine dei distrattori). */
export type Notes = [string?, string?, string?, string?];
export type OptionIndex = 0 | 1 | 2 | 3 | 4;

/** Contenuto di un quesito, comune a banca e generatori. */
export interface QuestionData {
  difficulty: Difficulty;
  /** Markdown leggero (codice, `<sup>`/`<sub>`, tabelle). */
  stem: string;
  answer: string;
  distractors: Distractors;
  /** Perché la risposta è giusta (+ passaggi). */
  explanation: string;
  /** Perché ciascun distrattore è sbagliato (stesso ordine di `distractors`). */
  notes?: Notes;
  /**
   * Opzioni non mescolate (es. «Tutte le precedenti»): l'ordine è quello di `distractors`
   * con la risposta inserita in posizione `answerPos` (default 4, ultima).
   */
  fixedOrder?: boolean;
  answerPos?: OptionIndex;
  /** 'scheda#ancora' (Fase 4). */
  theoryRef?: string;
  /** Riferimento sintetico al materiale, es. 'Lez. 2.2'. */
  sourceRef?: string;
}

/** Quesito di banca: id stabile 'b:<lezione>:<nnn>', mai riusato. */
export interface BankItem extends QuestionData {
  id: string;
  kind: KindId;
}

/** Generatore parametrico: puro e deterministico dato `rng`. */
export type Generator = (r: Rng, difficulty: Difficulty) => QuestionData;

/** Quesito pronto da mostrare, con opzioni già mescolate. */
export interface Question {
  /** Banca: 'b:…'; generato: 'gen:<kind>:<seed>:<difficoltà>'. */
  id: string;
  kind: KindId;
  lesson: string;
  topic: string;
  difficulty: Difficulty;
  stem: string;
  options: [string, string, string, string, string];
  correct: OptionIndex;
  explanation: string;
  /** Nota per ciascuna opzione (undefined per la corretta o se assente). */
  notes: (string | undefined)[];
  theoryRef?: string;
  sourceRef?: string;
  /** Solo per i generati. */
  seed?: number;
  generated: boolean;
}

/** Valori sfuggiti a un calcolo. `undefined reference` è ammesso: è un messaggio del linker. */
const BAD_TOKENS = /\b(NaN|Infinity|undefined(?! reference))\b|\[object /;

/** Controlla un `QuestionData` (e, se presenti, id e kind). Restituisce l'elenco degli errori. */
export function validateItem(item: QuestionData & { id?: string; kind?: string }): string[] {
  const errs: string[] = [];
  const opts = [item.answer, ...item.distractors];
  if (![1, 2, 3].includes(item.difficulty)) errs.push('difficoltà non valida');
  if (!item.stem?.trim()) errs.push('stem vuoto');
  if (!item.explanation?.trim()) errs.push('spiegazione vuota');
  if (item.distractors?.length !== DISTRACTORS)
    errs.push(`servono esattamente ${DISTRACTORS} distrattori`);
  if (opts.some((o) => typeof o !== 'string' || !o.trim())) errs.push('opzione vuota');
  const norm = opts.map((o) => String(o).trim().toLowerCase());
  if (new Set(norm).size !== norm.length) errs.push('opzioni non distinte');
  const texts = [item.stem, item.explanation, ...opts, ...(item.notes ?? [])];
  if (texts.some((t) => typeof t === 'string' && BAD_TOKENS.test(t)))
    errs.push('testo con NaN/Infinity/undefined');
  if (item.notes && item.notes.length > DISTRACTORS) errs.push('troppe note');
  if (item.answerPos !== undefined && !item.fixedOrder) errs.push('answerPos senza fixedOrder');
  if (item.kind !== undefined && !kindById(item.kind)) errs.push(`kind sconosciuto: ${item.kind}`);
  if (item.id !== undefined && !/^b:\d\.\d+b?:\d{3}$/.test(item.id))
    errs.push(`id non valido: ${item.id}`);
  return errs;
}

/** Seed derivato per l'ordine delle opzioni, indipendente dai dati generati. */
function orderSeed(seed: number): number {
  return (seed ^ 0x9e3779b9) >>> 0;
}

/**
 * Costruisce il quesito da mostrare. Stesso `seed` ⇒ stesso ordine delle opzioni.
 * @param id id da assegnare (default `item.id`).
 */
export function buildQuestion(
  item: QuestionData & { kind: KindId; id?: string },
  seed: number,
  id?: string,
): Question {
  const kind = kindById(item.kind);
  if (!kind) throw new Error(`Tipologia sconosciuta: ${item.kind}`);
  const qid = id ?? item.id;
  if (!qid) throw new Error('Quesito senza id');

  // Indici: 0 = risposta, 1..4 = distrattori.
  let order: number[];
  if (item.fixedOrder) {
    const pos = item.answerPos ?? DISTRACTORS;
    order = [1, 2, 3, 4];
    order.splice(pos, 0, 0);
  } else {
    order = rng(orderSeed(seed)).shuffle([0, 1, 2, 3, 4]);
  }
  const all = [item.answer, ...item.distractors];
  const notes = [undefined, ...(item.notes ?? [])];
  const options = order.map((i) => all[i]!) as Question['options'];
  return {
    id: qid,
    kind: item.kind,
    lesson: kind.lesson,
    topic: kind.topic,
    difficulty: item.difficulty,
    stem: item.stem,
    options,
    correct: order.indexOf(0) as Question['correct'],
    explanation: item.explanation,
    notes: order.map((i) => notes[i]),
    theoryRef: item.theoryRef,
    sourceRef: item.sourceRef,
    generated: qid.startsWith('gen:'),
  };
}
