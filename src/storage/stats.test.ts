import { describe, expect, it } from 'vitest';
import { EXAM_QUOTAS } from '../../content/exam';
import type { Attempt } from './attempts';
import { memoryStore } from './kv';
import { dayIndex } from './review';
import {
  backupDue,
  clearAllProgress,
  clearReviewCards,
  clearStudyStats,
  countdownText,
  daysUntil,
  deleteExamRecord,
  heatLevel,
  heatmap,
  isExamRecord,
  listExamHistory,
  parseDate,
  readiness,
  recentExamAverage,
  streak,
  weakestKinds,
  type ExamRecord,
} from './stats';

const at = (y: number, m: number, d: number, h = 10) => new Date(y, m - 1, d, h).getTime();

const mk = (kind: string, outcome: Attempt['outcome'], ts = at(2027, 1, 10)): Attempt => ({
  qid: `b:x:${kind}`,
  kind,
  lesson: '2.2',
  outcome,
  ms: 1000,
  ts,
  mode: 'allenamento',
});

const rep = (n: number, f: (i: number) => Attempt) => Array.from({ length: n }, (_, i) => f(i));

describe('prontezza (UAC-23)', () => {
  it('nessun dato ⇒ null', () => {
    expect(readiness([])).toBeNull();
  });

  it('tutte giuste ⇒ S = 96 e voto 24; tutte sbagliate ⇒ S = −48', () => {
    const ok = rep(10, () => mk('sched.rr', 'correct'));
    const r = readiness(ok, 42)!;
    expect(r.score).toBe(96);
    expect(r.grade).toBe(24);
    expect(r.covered).toBe(1);
    expect(readiness(rep(10, () => mk('sched.rr', 'wrong')))!.score).toBe(-48);
  });

  it('stima per area con quote della prova e media generale per le aree senza dati', () => {
    // CPU: 10 tentativi, 6 giuste, 2 errate, 2 vuote ⇒ (12 − 2)/10 = 1 punto per domanda.
    // Memoria: 5 tentativi, tutte vuote ⇒ 0. Le altre aree usano la media dei 15: 10/15.
    const cpu = [
      ...rep(6, () => mk('sched.rr', 'correct')),
      ...rep(2, () => mk('sched.rr', 'wrong')),
      ...rep(2, () => mk('sched.rr', 'blank')),
    ];
    const mem = rep(5, () => mk('pag.indirizzo', 'blank'));
    const r = readiness([...cpu, ...mem], 42)!;
    const q = (a: string) => EXAM_QUOTAS.find((x) => x.area === a)!.questions;
    const others = 48 - q('cpu') - q('memoria');
    const expected = q('cpu') * 1 + q('memoria') * 0 + others * (10 / 15);
    expect(r.score).toBeCloseTo(Math.round(expected * 10) / 10, 10);
    expect(r.areas.find((a) => a.area === 'cpu')).toMatchObject({ attempts: 10, perQuestion: 1 });
    expect(r.areas.find((a) => a.area === 'fondamenti')?.perQuestion).toBeNull();
    expect(r.covered).toBe(2);
  });

  it('usa solo gli ultimi 40 tentativi di ogni area', () => {
    const old = rep(100, (i) => mk('sched.rr', 'wrong', at(2027, 1, 1) + i));
    const recent = rep(40, (i) => mk('sched.rr', 'correct', at(2027, 2, 1) + i));
    expect(readiness([...recent, ...old])!.score).toBe(96);
  });
});

describe('tipologie deboli', () => {
  it('almeno 5 tentativi, accuratezza crescente, filtro disponibilità', () => {
    const data = [
      ...rep(5, (i) => mk('a.k', i < 1 ? 'correct' : 'wrong')), // 20%
      ...rep(6, (i) => mk('b.k', i < 3 ? 'correct' : 'wrong')), // 50%
      ...rep(4, () => mk('c.k', 'wrong')), // troppo pochi
      ...rep(5, (i) => mk('d.k', i < 1 ? 'correct' : 'blank')), // 20%, pari ad a.k
      ...rep(5, () => mk('e.k', 'correct')),
    ];
    expect(weakestKinds(data).map((w) => w.kind)).toEqual(['a.k', 'd.k', 'b.k']);
    expect(weakestKinds(data, 3, 5, (k) => k !== 'a.k').map((w) => w.kind)).toEqual([
      'd.k',
      'b.k',
      'e.k',
    ]);
  });
});

describe('heatmap e serie', () => {
  const today = dayIndex(at(2027, 5, 20));
  it('120 celle, conteggi per giorno locale, fuori finestra ignorati', () => {
    const cells = heatmap(
      [
        mk('x', 'correct', at(2027, 5, 20, 1)),
        mk('x', 'wrong', at(2027, 5, 20, 23)),
        mk('x', 'correct', at(2027, 5, 18)),
        mk('x', 'correct', at(2026, 1, 1)),
      ],
      today,
    );
    expect(cells).toHaveLength(120);
    expect(cells[119]).toEqual({ day: today, count: 2, correct: 1 });
    expect(cells[117]!.count).toBe(1);
    expect(cells.reduce((s, c) => s + c.count, 0)).toBe(3);
  });
  it('livelli e serie (oggi vuoto non interrompe la serie di ieri)', () => {
    expect([0, 1, 9, 10, 24, 25, 49, 50].map(heatLevel)).toEqual([0, 1, 1, 2, 2, 3, 3, 4]);
    const cells = [1, 0, 3, 2, 5].map((count, i) => ({ day: i, count, correct: 0 }));
    expect(streak(cells)).toBe(3);
    expect(streak([...cells, { day: 5, count: 0, correct: 0 }])).toBe(3);
    expect(streak([{ day: 0, count: 0, correct: 0 }])).toBe(0);
  });
});

describe('countdown', () => {
  it('giorni alla data d’appello', () => {
    const today = dayIndex(at(2027, 1, 30, 22));
    expect(daysUntil('2027-02-01', today)).toBe(2);
    expect(daysUntil('2027-01-30', today)).toBe(0);
    expect(daysUntil('2027-01-29', today)).toBe(-1);
    expect(daysUntil('2027-02-30', today)).toBeNull();
    expect(parseDate('31/01/2027')).toBeNull();
    expect(countdownText(2)).toBe('Mancano 2 giorni all’appello');
    expect(countdownText(1)).toBe('Manca 1 giorno all’appello');
  });
});

describe('storico simulazioni', () => {
  const rec = (ts: number, scaledScore: number): ExamRecord => ({
    ts,
    seed: 1,
    score: scaledScore,
    scaledScore,
    grade: 'INS',
    correct: 0,
    wrong: 0,
    blank: 48,
    total: 48,
    autoSubmitted: false,
    settings: { threshold: 42, shared: false, size: 48, extraPercent: 0 },
  });
  it('legge solo le chiavi h-*, dalla più recente; media delle ultime 3', async () => {
    const store = memoryStore();
    await store.set('exams', 'h-1', rec(1, 40));
    await store.set('exams', 'h-3', rec(3, 60));
    await store.set('exams', 'h-2', rec(2, 50));
    await store.set('exams', 'h-4', rec(4, 71));
    await store.set('exams', 'current', { v: 1 });
    const h = await listExamHistory(store);
    expect(h.map((r) => r.ts)).toEqual([4, 3, 2, 1]);
    expect(h.map((r) => r.key)).toEqual(['h-4', 'h-3', 'h-2', 'h-1']);
    expect(recentExamAverage(h)).toBe(60.3);
    expect(recentExamAverage([])).toBeNull();
    expect(isExamRecord({ ts: 1 })).toBe(false);
  });

  it('cancellazione mirata e reset progressi', async () => {
    const store = memoryStore();
    await store.set('attempts', 'a1', mk('sched.rr', 'correct'));
    await store.set('review', 'b:1.1:001', { id: 'b:1.1:001' });
    await store.set('exams', 'h-1', rec(1, 40));
    await store.set('exams', 'h-2', rec(2, 50));
    await store.set('exams', 'current', { v: 1 });

    await deleteExamRecord('h-1', store);
    await deleteExamRecord('current', store); // ignorato perché non h-*
    expect((await listExamHistory(store)).map((r) => r.key)).toEqual(['h-2']);
    expect(await store.get('exams', 'current')).toEqual({ v: 1 });

    await clearStudyStats(store);
    expect(await store.list('attempts')).toEqual([]);
    expect(await listExamHistory(store)).toEqual([]);
    expect(await store.get('exams', 'current')).toEqual({ v: 1 });
    expect(await store.list('review')).toHaveLength(1);

    await clearReviewCards(store);
    expect(await store.list('review')).toEqual([]);

    await store.set('attempts', 'a2', mk('sched.rr', 'wrong'));
    await store.set('exams', 'current', { v: 1 });
    const lsMap = new Map<string, string>([
      ['so-bookmarks', '[]'],
      ['so-appello', '2027-06-20'],
      ['so-theme', 'dark'],
      ['so-a11y', '{}'],
    ]);
    const mockLs: Pick<Storage, 'removeItem'> = {
      removeItem: (k) => {
        lsMap.delete(k);
      },
    };
    await clearAllProgress(store, mockLs);
    expect(await store.list('attempts')).toEqual([]);
    expect(await store.get('exams', 'current')).toBeUndefined();
    expect(lsMap.has('so-bookmarks')).toBe(false);
    expect(lsMap.has('so-appello')).toBe(false);
    expect(lsMap.get('so-theme')).toBe('dark');
    expect(lsMap.get('so-a11y')).toBe('{}');
  });

  it('backupDue segnala dopo 10 risposte se manca o supera 14 giorni', () => {
    const now = Date.UTC(2026, 5, 20);
    expect(backupDue(9, null, now)).toBe(false);
    expect(backupDue(10, null, now)).toBe(true);
    expect(backupDue(10, new Date(now - 5 * 86_400_000).toISOString(), now)).toBe(false);
    expect(backupDue(10, new Date(now - 15 * 86_400_000).toISOString(), now)).toBe(true);
    expect(backupDue(10, 'data-non-valida', now)).toBe(true);
  });
});
