// Tentativi di risposta (IndexedDB `allenamento-so`, collezione 'attempts').

import type { Outcome } from '../engine/scoring';
import { getStore, type LocalStore } from './kv';

export type AttemptMode = 'allenamento' | 'simulazione' | 'ripasso' | 'sprint';

export interface Attempt {
  /** Id del quesito: 'b:…' oppure 'gen:<kind>:<seed>:<d>'. */
  qid: string;
  kind: string;
  lesson: string;
  outcome: Outcome;
  /** Tempo impiegato in ms. */
  ms: number;
  /** Timestamp (ms da epoch). */
  ts: number;
  mode: AttemptMode;
}

let counter = 0;

function attemptKey(a: Attempt): string {
  counter = (counter + 1) % 1_000_000;
  return `${String(a.ts).padStart(15, '0')}-${String(counter).padStart(6, '0')}`;
}

export function isAttempt(x: unknown): x is Attempt {
  if (!x || typeof x !== 'object') return false;
  const a = x as Record<string, unknown>;
  return (
    typeof a.qid === 'string' &&
    typeof a.kind === 'string' &&
    typeof a.lesson === 'string' &&
    (a.outcome === 'correct' || a.outcome === 'wrong' || a.outcome === 'blank') &&
    typeof a.ms === 'number' &&
    Number.isFinite(a.ms) &&
    typeof a.ts === 'number' &&
    Number.isFinite(a.ts) &&
    typeof a.mode === 'string'
  );
}

export async function recordAttempt(a: Attempt, store?: LocalStore): Promise<void> {
  const s = store ?? (await getStore());
  await s.set('attempts', attemptKey(a), a);
}

export async function listAttempts(store?: LocalStore): Promise<Attempt[]> {
  const s = store ?? (await getStore());
  const all = await s.list<unknown>('attempts');
  return all.filter(isAttempt).sort((x, y) => x.ts - y.ts);
}

export interface KindStats {
  attempts: number;
  correct: number;
  wrong: number;
  blank: number;
  /** Frazione di risposte corrette (0 se nessun tentativo). */
  accuracy: number;
  avgMs: number;
}

/** Statistiche aggregate per chiave (es. kind o lesson). Funzione pura. */
export function statsBy(
  attempts: readonly Attempt[],
  key: (a: Attempt) => string,
): Map<string, KindStats> {
  const out = new Map<string, KindStats>();
  for (const a of attempts) {
    const k = key(a);
    const s = out.get(k) ?? {
      attempts: 0,
      correct: 0,
      wrong: 0,
      blank: 0,
      accuracy: 0,
      avgMs: 0,
    };
    s.avgMs = (s.avgMs * s.attempts + a.ms) / (s.attempts + 1);
    s.attempts++;
    s[a.outcome]++;
    s.accuracy = s.correct / s.attempts;
    out.set(k, s);
  }
  return out;
}
