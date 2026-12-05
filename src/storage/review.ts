// Ripasso spaziato Leitner a 4 box (IndexedDB `allenamento-so`, collezione 'review').
// Errori e risposte «non so» (blank) mettono la carta nel box 1; una risposta corretta su una carta
// in scadenza la promuove al box successivo; corretta nel box 4 ⇒ carta ritirata (imparata).
// I generati hanno una carta per tipologia (`gen:<kind>`): si ripropongono con nuovi dati.

import type { Difficulty } from '../engine/question';
import { recordAttempt, type Attempt } from './attempts';
import { getStore, type LocalStore } from './kv';

/** Intervallo in giorni prima della prossima revisione, per box 1..4. */
export const LEITNER_DAYS = [1, 3, 7, 14] as const;
export type Box = 1 | 2 | 3 | 4;

export interface ReviewCard {
  /** Banca: id del quesito; generati: `gen:<kind>`. */
  id: string;
  kind: string;
  lesson: string;
  box: Box;
  /** Giorno (indice locale, vedi `dayIndex`) dal quale la carta è da ripassare. */
  due: number;
  /** Difficoltà con cui riproporre i generati (quella dell'ultimo errore). */
  difficulty: Difficulty;
  /** Numero di volte in cui la carta è tornata nel box 1. */
  lapses: number;
  /** Timestamp dell'ultimo aggiornamento. */
  updated: number;
}

const DAY_MS = 86_400_000;

/** Indice del giorno di calendario locale di `ts` (giorni da epoch, indipendente dall'ora legale). */
export function dayIndex(ts: number): number {
  const d = new Date(ts);
  return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY_MS);
}

/** Data locale (mezzanotte) corrispondente a un indice di giorno. */
export function dayToDate(day: number): Date {
  const u = new Date(day * DAY_MS);
  return new Date(u.getUTCFullYear(), u.getUTCMonth(), u.getUTCDate());
}

export function reviewKey(qid: string, kind: string): string {
  return qid.startsWith('gen:') ? `gen:${kind}` : qid;
}

function difficultyOf(qid: string): Difficulty {
  const m = /^gen:.+:([123])$/.exec(qid);
  return m ? (Number(m[1]) as Difficulty) : 2;
}

/**
 * Nuovo stato della carta dopo un tentativo. Funzione pura.
 * - `undefined`: nessuna modifica; `null`: carta da rimuovere (imparata).
 */
export function nextCard(
  card: ReviewCard | undefined,
  a: Pick<Attempt, 'qid' | 'kind' | 'lesson' | 'outcome' | 'ts'>,
): ReviewCard | null | undefined {
  const today = dayIndex(a.ts);
  if (a.outcome !== 'correct') {
    return {
      id: reviewKey(a.qid, a.kind),
      kind: a.kind,
      lesson: a.lesson,
      box: 1,
      due: today + LEITNER_DAYS[0],
      difficulty: a.qid.startsWith('gen:') ? difficultyOf(a.qid) : 2,
      lapses: (card?.lapses ?? 0) + 1,
      updated: a.ts,
    };
  }
  // Corretta: conta solo per le carte già in scadenza (non si saltano gli intervalli).
  if (!card || card.due > today) return undefined;
  if (card.box === 4) return null;
  const box = (card.box + 1) as Box;
  return { ...card, box, due: today + LEITNER_DAYS[box - 1]!, updated: a.ts };
}

export function isReviewCard(x: unknown): x is ReviewCard {
  if (!x || typeof x !== 'object') return false;
  const c = x as Record<string, unknown>;
  return (
    typeof c.id === 'string' &&
    typeof c.kind === 'string' &&
    typeof c.lesson === 'string' &&
    (c.box === 1 || c.box === 2 || c.box === 3 || c.box === 4) &&
    Number.isInteger(c.due) &&
    (c.difficulty === 1 || c.difficulty === 2 || c.difficulty === 3) &&
    Number.isInteger(c.lapses) &&
    typeof c.updated === 'number' &&
    Number.isFinite(c.updated)
  );
}

/** Carte da ripassare oggi: prima le più in ritardo, poi i box più bassi. */
export function dueCards(cards: readonly ReviewCard[], today: number): ReviewCard[] {
  return cards
    .filter((c) => c.due <= today)
    .sort((x, y) => x.due - y.due || x.box - y.box || x.updated - y.updated);
}

export function boxCounts(cards: readonly ReviewCard[]): [number, number, number, number] {
  const out: [number, number, number, number] = [0, 0, 0, 0];
  for (const c of cards) out[c.box - 1] = (out[c.box - 1] ?? 0) + 1;
  return out;
}

/** Primo giorno futuro con carte in scadenza (null se nessuna). */
export function nextDueDay(cards: readonly ReviewCard[], today: number): number | null {
  let best: number | null = null;
  for (const c of cards) if (c.due > today && (best === null || c.due < best)) best = c.due;
  return best;
}

export async function listCards(store?: LocalStore): Promise<ReviewCard[]> {
  const s = store ?? (await getStore());
  return (await s.list<unknown>('review')).filter(isReviewCard);
}

/**
 * Registra i tentativi e aggiorna le carte Leitner, in sequenza (più tentativi sulla stessa
 * tipologia generata, es. in una Simulazione, non si sovrascrivono a vicenda).
 */
export async function recordAnswers(attempts: readonly Attempt[], store?: LocalStore) {
  const s = store ?? (await getStore());
  for (const a of attempts) {
    await recordAttempt(a, s);
    const key = reviewKey(a.qid, a.kind);
    const old = await s.get<unknown>('review', key);
    const next = nextCard(isReviewCard(old) ? old : undefined, a);
    if (next === null) await s.del('review', key);
    else if (next) await s.set('review', key, next);
  }
}

/** Rimuove una carta (es. quesito di banca non più esistente). */
export async function dropCard(id: string, store?: LocalStore) {
  const s = store ?? (await getStore());
  await s.del('review', id);
}
