// Logica pura di supporto alla sessione di Ripasso (caricamento lezioni e pulizia carte obsolete).

import type { ReviewCard } from '../storage/review';

/** Lezioni di banca da caricare per materializzare `queue`, escludendo quelle già in cache. */
export function missingReviewLessons(
  queue: readonly Pick<ReviewCard, 'id' | 'lesson'>[],
  loadedLessons: ReadonlySet<string>,
  bankLessons: readonly string[],
): string[] {
  const needed = new Set<string>();
  for (const c of queue) {
    if (
      !c.id.startsWith('gen:') &&
      bankLessons.includes(c.lesson) &&
      !loadedLessons.has(c.lesson)
    ) {
      needed.add(c.lesson);
    }
  }
  return [...needed];
}

/**
 * Decide se rimuovere definitivamente una carta non materializzabile.
 * Evita di cancellare carte di banca la cui lezione non è stata ancora caricata.
 */
export function shouldDropCard(
  card: Pick<ReviewCard, 'id' | 'kind' | 'lesson'>,
  loadedLessons: ReadonlySet<string>,
  bankLessons: readonly string[],
  hasGenerator: (kind: string) => boolean,
): boolean {
  if (card.id.startsWith('gen:')) return !hasGenerator(card.kind);
  return !bankLessons.includes(card.lesson) || loadedLessons.has(card.lesson);
}
