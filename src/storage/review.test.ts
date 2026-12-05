import { describe, expect, it } from 'vitest';
import type { Attempt } from './attempts';
import { listAttempts } from './attempts';
import { memoryStore } from './kv';
import {
  boxCounts,
  dayIndex,
  dayToDate,
  dueCards,
  isReviewCard,
  listCards,
  nextCard,
  nextDueDay,
  recordAnswers,
  reviewKey,
  type ReviewCard,
} from './review';

const at = (y: number, m: number, d: number, h = 10) => new Date(y, m - 1, d, h).getTime();

const att = (over: Partial<Attempt>): Attempt => ({
  qid: 'b:2.5:003',
  kind: 'pag.teoria',
  lesson: '2.5',
  outcome: 'wrong',
  ms: 1000,
  ts: at(2027, 1, 10),
  mode: 'allenamento',
  ...over,
});

describe('giorni locali', () => {
  it('dayIndex ignora l’ora e cambia a mezzanotte locale', () => {
    expect(dayIndex(at(2027, 1, 10, 0))).toBe(dayIndex(at(2027, 1, 10, 23)));
    expect(dayIndex(at(2027, 1, 11, 0)) - dayIndex(at(2027, 1, 10, 23))).toBe(1);
    // Attraverso il cambio dell'ora legale.
    expect(dayIndex(at(2027, 4, 1)) - dayIndex(at(2027, 3, 1))).toBe(31);
  });
  it('dayToDate è l’inversa di dayIndex', () => {
    const d = dayIndex(at(2027, 6, 15, 18));
    const back = dayToDate(d);
    expect([back.getFullYear(), back.getMonth(), back.getDate()]).toEqual([2027, 5, 15]);
    expect(dayIndex(back.getTime())).toBe(d);
  });
});

describe('Leitner (UAC-22)', () => {
  const day0 = dayIndex(at(2027, 1, 10));

  it('errore e «non so» ⇒ box 1, da ripassare il giorno dopo', () => {
    const c = nextCard(undefined, att({}));
    expect(c).toMatchObject({ id: 'b:2.5:003', box: 1, due: day0 + 1, lapses: 1 });
    expect(nextCard(undefined, att({ outcome: 'blank' }))).toMatchObject({ box: 1 });
  });

  it('corretta senza carta: nessuna carta nuova', () => {
    expect(nextCard(undefined, att({ outcome: 'correct' }))).toBeUndefined();
  });

  it('box 1 → 2 → 3 → 4 con intervalli 1/3/7/14, poi ritirata', () => {
    let c = nextCard(undefined, att({})) as ReviewCard;
    let day = c.due;
    const expected: [number, number][] = [
      [2, 3],
      [3, 7],
      [4, 14],
    ];
    for (const [box, gap] of expected) {
      const ts = dayToDate(day).getTime() + 9 * 3_600_000;
      c = nextCard(c, att({ outcome: 'correct', ts })) as ReviewCard;
      expect(c.box).toBe(box);
      expect(c.due - day).toBe(gap);
      day = c.due;
    }
    const ts = dayToDate(day).getTime() + 3_600_000;
    expect(nextCard(c, att({ outcome: 'correct', ts }))).toBeNull();
  });

  it('corretta prima della scadenza non promuove; errore da qualsiasi box ⇒ box 1', () => {
    const c: ReviewCard = {
      id: 'b:2.5:003',
      kind: 'pag.teoria',
      lesson: '2.5',
      box: 3,
      due: day0 + 5,
      difficulty: 2,
      lapses: 1,
      updated: 0,
    };
    expect(nextCard(c, att({ outcome: 'correct' }))).toBeUndefined();
    expect(nextCard(c, att({}))).toMatchObject({ box: 1, due: day0 + 1, lapses: 2 });
  });

  it('i generati hanno una carta per tipologia con la difficoltà dell’errore', () => {
    const qid = 'gen:sched.rr:12345:3';
    expect(reviewKey(qid, 'sched.rr')).toBe('gen:sched.rr');
    expect(nextCard(undefined, att({ qid, kind: 'sched.rr', lesson: '2.2' }))).toMatchObject({
      id: 'gen:sched.rr',
      kind: 'sched.rr',
      difficulty: 3,
    });
    // Un nuovo seed della stessa tipologia aggiorna la stessa carta.
    const c = nextCard(undefined, att({ qid, kind: 'sched.rr' })) as ReviewCard;
    const later = dayToDate(c.due).getTime() + 3_600_000;
    const up = nextCard(
      c,
      att({ qid: 'gen:sched.rr:9:3', kind: 'sched.rr', outcome: 'correct', ts: later }),
    );
    expect(up).toMatchObject({ id: 'gen:sched.rr', box: 2 });
  });

  it('dueCards, boxCounts, nextDueDay', () => {
    const mk = (id: string, box: ReviewCard['box'], due: number): ReviewCard => ({
      id,
      kind: 'k',
      lesson: '1.1',
      box,
      due,
      difficulty: 2,
      lapses: 1,
      updated: 0,
    });
    const cards = [mk('a', 2, 10), mk('b', 1, 10), mk('c', 1, 8), mk('d', 4, 20)];
    expect(dueCards(cards, 10).map((c) => c.id)).toEqual(['c', 'b', 'a']);
    expect(boxCounts(cards)).toEqual([2, 1, 0, 1]);
    expect(nextDueDay(cards, 10)).toBe(20);
    expect(nextDueDay(cards, 20)).toBeNull();
    expect(isReviewCard(cards[0])).toBe(true);
    expect(isReviewCard({ ...cards[0], box: 5 })).toBe(false);
  });
});

describe('recordAnswers', () => {
  it('un errore in Allenamento ricompare nel Ripasso il giorno dopo', async () => {
    const store = memoryStore();
    await recordAnswers([att({})], store);
    const cards = await listCards(store);
    expect(dueCards(cards, dayIndex(at(2027, 1, 10, 23)))).toHaveLength(0);
    expect(dueCards(cards, dayIndex(at(2027, 1, 11, 8))).map((c) => c.id)).toEqual(['b:2.5:003']);
    expect(await listAttempts(store)).toHaveLength(1);
  });

  it('più generati della stessa tipologia in sequenza: una sola carta, lapses cumulati', async () => {
    const store = memoryStore();
    await recordAnswers(
      [
        att({ qid: 'gen:mem.tlb:1:2', kind: 'mem.tlb' }),
        att({ qid: 'gen:mem.tlb:2:2', kind: 'mem.tlb', outcome: 'blank' }),
        att({ qid: 'b:2.6:001', kind: 'tlb.teoria', outcome: 'correct' }),
      ],
      store,
    );
    const cards = await listCards(store);
    expect(cards).toHaveLength(1);
    expect(cards[0]).toMatchObject({ id: 'gen:mem.tlb', lapses: 2 });
  });

  it('una carta imparata viene rimossa', async () => {
    const store = memoryStore();
    const card: ReviewCard = {
      id: 'b:2.5:003',
      kind: 'pag.teoria',
      lesson: '2.5',
      box: 4,
      due: dayIndex(at(2027, 1, 10)),
      difficulty: 2,
      lapses: 1,
      updated: 0,
    };
    await store.set('review', card.id, card);
    await recordAnswers([att({ outcome: 'correct', mode: 'ripasso' })], store);
    expect(await listCards(store)).toHaveLength(0);
  });
});
