import { describe, expect, it } from 'vitest';
import { missingReviewLessons, shouldDropCard } from './review';

const card = (id: string, lesson: string, kind = 'k') => ({ id, lesson, kind });

describe('review helpers', () => {
  const bankLessons = ['1.1', '2.4', '2.5'];
  const hasGen = (k: string) => k === 'sched.rr';

  it('seconda sessione con nuove lezioni richiede il caricamento delle lezioni mancanti', () => {
    const loaded = new Set(['1.1']);
    const queue = [
      card('b:1.1:001', '1.1'),
      card('b:2.4:003', '2.4'),
      card('b:2.5:002', '2.5'),
      card('gen:sched.rr', '2.2', 'sched.rr'),
      card('b:9.9:001', '9.9'),
    ];
    expect(missingReviewLessons(queue, loaded, bankLessons)).toEqual(['2.4', '2.5']);
  });

  it('carta di lezione non ancora caricata non viene droppata', () => {
    const loaded = new Set(['1.1']);
    expect(shouldDropCard(card('b:2.4:003', '2.4'), loaded, bankLessons, hasGen)).toBe(false);
  });

  it('carta di lezione caricata ma id inesistente (o lezione/generatore inesistente) viene droppata', () => {
    const loaded = new Set(['1.1', '2.4']);
    expect(shouldDropCard(card('b:2.4:999', '2.4'), loaded, bankLessons, hasGen)).toBe(true);
    expect(shouldDropCard(card('b:9.9:001', '9.9'), loaded, bankLessons, hasGen)).toBe(true);
    expect(
      shouldDropCard(card('gen:sched.rr', '2.2', 'sched.rr'), loaded, bankLessons, hasGen),
    ).toBe(false);
    expect(shouldDropCard(card('gen:missing', '2.2', 'missing'), loaded, bankLessons, hasGen)).toBe(
      true,
    );
  });
});
