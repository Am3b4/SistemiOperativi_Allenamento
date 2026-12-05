// Sprint lampo: 10 domande sulle 3 tipologie più deboli (≥ 5 tentativi), con ripiego su tipologie
// casuali quando i dati non bastano. Logica pura.

import type { BankItem, Difficulty } from '../engine/question';
import type { Rng } from '../engine/rng';
import type { Attempt } from '../storage/attempts';
import { MIN_ATTEMPTS, weakestKinds } from '../storage/stats';
import type { Pick } from './training';

export const SPRINT_SIZE = 10;
export const SPRINT_KINDS = 3;

export interface SprintKinds {
  kinds: string[];
  /** Quante tipologie vengono dai dati (le altre sono casuali). */
  fromData: number;
}

/** Sceglie le tipologie dello sprint tra quelle disponibili. */
export function sprintKinds(
  attempts: readonly Attempt[],
  available: readonly string[],
  r: Rng,
): SprintKinds {
  const weak = weakestKinds(attempts, SPRINT_KINDS, MIN_ATTEMPTS, (k) => available.includes(k)).map(
    (w) => w.kind,
  );
  const rest = r.shuffle(available.filter((k) => !weak.includes(k)));
  return {
    kinds: [...weak, ...rest].slice(0, SPRINT_KINDS),
    fromData: weak.length,
  };
}

/**
 * Piano di `size` domande a turno sulle tipologie (la più debole per prima). Per la banca si usano
 * item distinti finché possibile; i generati hanno difficoltà casuale.
 */
export function sprintPlan(
  kinds: readonly string[],
  bank: readonly BankItem[],
  generated: (kind: string) => boolean,
  r: Rng,
  size = SPRINT_SIZE,
): Pick[] {
  const usable = kinds.filter((k) => generated(k) || bank.some((b) => b.kind === k));
  if (usable.length === 0) return [];
  const decks = new Map<string, BankItem[]>();
  const out: Pick[] = [];
  for (let i = 0; i < size; i++) {
    const kind = usable[i % usable.length]!;
    if (generated(kind)) {
      out.push({ type: 'gen', kind, difficulty: r.int(1, 3) as Difficulty });
      continue;
    }
    let deck = decks.get(kind);
    if (!deck || deck.length === 0) {
      deck = r.shuffle(bank.filter((b) => b.kind === kind));
      decks.set(kind, deck);
    }
    out.push({ type: 'bank', item: deck.pop()! });
  }
  return out;
}
