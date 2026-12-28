// UAC-13 (composizione), UAC-14 (stato e tempo), UAC-16 (calcoli della revisione), UAC-17 (seed).
import { describe, expect, it } from 'vitest';
import { EXAM, EXAM_QUOTAS, sectionOfArea } from '../../content/exam';
import { KINDS, kindById } from '../../content/kinds';
import { LESSONS } from '../../content/topics';
import {
  answer,
  apportion,
  board,
  composeExam,
  createSession,
  entryKind,
  examPlan,
  goTo,
  gradeSession,
  isExamSession,
  isExpired,
  nextUnanswered,
  remainingMs,
  resume,
  submit,
  toggleFlag,
  type ExamAvailability,
  type ExamSettings,
} from './exam';
import type { BankItem, Question } from './question';

/** Banca fittizia: `perKind` item per ogni tipologia di teoria delle aree indicate. */
function fakeBank(perKind: number, areas?: string[]): BankItem[] {
  const counters = new Map<string, number>();
  const out: BankItem[] = [];
  for (const k of KINDS) {
    if (k.mode !== 'teoria' || (areas && !areas.includes(k.examArea))) continue;
    for (let i = 0; i < perKind; i++) {
      const n = (counters.get(k.lesson) ?? 0) + 1;
      counters.set(k.lesson, n);
      out.push({
        id: `b:${k.lesson}:${String(n).padStart(3, '0')}`,
        kind: k.id,
        difficulty: 2,
        stem: 'x',
        answer: 'a',
        distractors: ['b', 'c', 'd', 'e'],
        explanation: 'e',
      });
    }
  }
  return out;
}

const FULL: ExamAvailability = { bank: fakeBank(30), hasGenerator: () => true };
const PHASE2_AREAS = ['fondamenti', 'cpu', 'memoria'];
const PARTIAL: ExamAvailability = {
  bank: fakeBank(30, PHASE2_AREAS),
  hasGenerator: (k) => PHASE2_AREAS.includes(kindById(k)?.examArea ?? ''),
};
const bankById = new Map(FULL.bank.map((b) => [b.id, b]));
const areaOf = (id: string) => kindById(entryKind(id, bankById)!)!.examArea;

const SETTINGS: ExamSettings = { threshold: 42, extraPercent: 0, size: 48, shared: false };

describe('apportion', () => {
  it('somma esatta, resti più grandi', () => {
    expect(apportion([6, 11, 13], 48)).toEqual([10, 17, 21]);
    expect(apportion([1, 1, 1], 4)).toEqual([2, 1, 1]);
    expect(apportion([6, 11, 13, 9, 9], 48)).toEqual([6, 11, 13, 9, 9]);
  });
});

describe('composeExam (UAC-13, UAC-17)', () => {
  it('con tutte le aree rispetta le quote di content/exam.ts', () => {
    for (let seed = 1; seed <= 300; seed++) {
      const paper = composeExam(seed, FULL);
      expect(paper.entries).toHaveLength(EXAM.questions);
      const ids = paper.entries.map((e) => e.id);
      expect(new Set(ids).size).toBe(ids.length);
      for (const q of EXAM_QUOTAS) {
        const inArea = ids.filter((id) => areaOf(id) === q.area);
        const gen = inArea.filter((id) => id.startsWith('gen:')).length;
        expect(inArea.length, `${q.area} seed ${seed}`).toBe(q.questions);
        expect(gen).toBeGreaterThanOrEqual(q.generated[0]);
        expect(gen).toBeLessThanOrEqual(q.generated[1]);
      }
      const perKind = new Map<string, number>();
      for (const id of ids.filter((x) => x.startsWith('gen:'))) {
        const k = id.split(':')[1]!;
        perKind.set(k, (perKind.get(k) ?? 0) + 1);
      }
      expect(Math.max(...perKind.values())).toBeLessThanOrEqual(EXAM.maxPerGeneratorKind);
    }
  });

  it('stesso seed ⇒ stessa prova (anche con banca in ordine diverso); seed diversi ⇒ prove diverse', () => {
    const a = composeExam(123456, FULL);
    const b = composeExam(123456, { ...FULL, bank: [...FULL.bank].reverse() });
    expect(b).toEqual(a);
    expect(composeExam(123457, FULL).entries).not.toEqual(a.entries);
  });

  it('4 sezioni da 12 nell’ordine del compito e, dentro, domande ordinate per lezione', () => {
    const paper = composeExam(99, FULL);
    const kinds = paper.entries.map((e) => kindById(entryKind(e.id, bankById)!)!);
    expect(kinds.map((k) => sectionOfArea(k.examArea))).toEqual(
      Array.from({ length: 48 }, (_, i) => Math.floor(i / 12)),
    );
    for (const area of EXAM_QUOTAS.map((q) => q.area)) {
      const idx = kinds
        .filter((k) => k.examArea === area)
        .map((k) => LESSONS.findIndex((l) => l.id === k.lesson));
      expect([...idx].sort((x, y) => x - y)).toEqual(idx);
    }
  });

  it('solo generatori ammessi in prova, alle difficoltà previste, e niente Parte 5', () => {
    const allowed = Object.assign({}, ...EXAM_QUOTAS.map((q) => q.generators)) as Record<
      string,
      readonly number[]
    >;
    for (let seed = 1; seed <= 200; seed++) {
      for (const { id } of composeExam(seed, FULL).entries) {
        if (id.startsWith('gen:')) {
          const [, kind, , d] = id.split(':');
          expect(allowed[kind!], id).toContain(Number(d));
        } else expect(id.startsWith('b:5.'), id).toBe(false);
      }
    }
  });

  it('aree senza contenuti: quote ridistribuite, sempre 48 domande', () => {
    for (let seed = 1; seed <= 100; seed++) {
      const plan = examPlan(seed, PARTIAL);
      expect(plan.map((p) => p.area)).toEqual(PHASE2_AREAS);
      expect(plan.reduce((a, p) => a + p.theory + p.generated, 0)).toBe(48);
      const paper = composeExam(seed, PARTIAL);
      expect(paper.entries).toHaveLength(48);
      expect(new Set(paper.entries.map((e) => e.id)).size).toBe(48);
    }
  });

  it('prova ridotta (DSA) e contenuti insufficienti', () => {
    const reduced = composeExam(5, FULL, 36).entries;
    expect(reduced).toHaveLength(36);
    // 9 domande per sezione.
    const perSection = [0, 0, 0, 0];
    for (const e of reduced) perSection[sectionOfArea(areaOf(e.id))]! += 1;
    expect(perSection).toEqual([9, 9, 9, 9]);
    const tiny: ExamAvailability = { bank: fakeBank(1, ['fondamenti']), hasGenerator: () => false };
    expect(() => composeExam(1, tiny)).toThrow(/insufficienti/);
  });
});

describe('sessione (UAC-14)', () => {
  const paper = composeExam(42, FULL);
  const t0 = 1_700_000_000_000;

  it('durata con tempo extra DSA', () => {
    expect(createSession(paper, SETTINGS, t0).durationMs).toBe(50 * 60_000);
    expect(createSession(paper, { ...SETTINGS, extraPercent: 30 }, t0).durationMs).toBe(
      65 * 60_000,
    );
  });

  it('risposte, «da rivedere», navigazione e tempo per domanda', () => {
    let s = createSession(paper, SETTINGS, t0);
    s = answer(s, 2, t0 + 1000);
    s = toggleFlag(s, t0 + 1500);
    s = goTo(s, 5, t0 + 10_000);
    s = answer(s, 0, t0 + 11_000);
    s = answer(s, 0, t0 + 12_000); // stessa opzione: tolta
    expect(s.answers[0]).toBe(2);
    expect(s.answers[5]).toBeNull();
    expect(s.timeMs[0]).toBe(10_000);
    expect(board(s)[0]).toEqual({ index: 0, state: 'risposta', flagged: true });
    expect(board(s)[5]!.state).toBe('vuota');
    expect(nextUnanswered(s)).toBe(6);
    expect(answer(s, 7, t0).answers).toEqual(s.answers); // opzione non valida
  });

  it('ripresa dopo chiusura: risposte e tempo residuo corretti; scaduta ⇒ consegna automatica', () => {
    let s = createSession(paper, SETTINGS, t0);
    s = answer(s, 1, t0 + 5000);
    const restored = JSON.parse(JSON.stringify(s)) as unknown;
    expect(isExamSession(restored)).toBe(true);
    if (!isExamSession(restored)) return;
    const later = t0 + 10 * 60_000;
    const r = resume(restored, later);
    expect(r.answers[0]).toBe(1);
    expect(remainingMs(r, later)).toBe(40 * 60_000);
    expect(r.enteredAt).toBe(later);

    const expired = resume(restored, t0 + 51 * 60_000);
    expect(expired.submittedAt).toBe(t0 + 50 * 60_000);
    expect(expired.autoSubmitted).toBe(true);
    expect(remainingMs(expired, t0 + 60 * 60_000)).toBe(0);
  });

  it('a tempo scaduto o dopo la consegna non si può più rispondere', () => {
    let s = createSession(paper, SETTINGS, t0);
    const late = t0 + 50 * 60_000;
    expect(isExpired(s, late)).toBe(true);
    expect(answer(s, 1, late)).toBe(s);
    s = submit(s, t0 + 60_000);
    expect(submit(s, t0 + 70_000)).toBe(s);
    expect(answer(s, 1, t0 + 61_000)).toBe(s);
    expect(goTo(s, 3, t0 + 62_000).current).toBe(3); // revisione navigabile
  });

  it('isExamSession scarta dati malformati', () => {
    const s = createSession(paper, SETTINGS, t0);
    expect(isExamSession(null)).toBe(false);
    expect(isExamSession({ ...s, v: 1 })).toBe(false); // vecchio formato (4 opzioni, 30 minuti)
    expect(isExamSession({ ...s, answers: s.answers.map(() => 4) })).toBe(true); // opzione E
    expect(isExamSession({ ...s, answers: s.answers.map(() => 5) })).toBe(false);
    expect(isExamSession({ ...s, answers: s.answers.slice(1) })).toBe(false);
    expect(isExamSession({ ...s, answers: s.answers.map(() => 9) })).toBe(false);
    expect(isExamSession({ ...s, current: 48 })).toBe(false);
    expect(isExamSession({ ...s, settings: undefined })).toBe(false);
    expect(isExamSession({ ...s, settings: { ...s.settings, threshold: 96 } })).toBe(false);
    expect(isExamSession({ ...s, settings: { ...s.settings, threshold: 100 } })).toBe(false);
    expect(isExamSession({ ...s, settings: { ...s.settings, threshold: -1 } })).toBe(false);
  });
});

describe('correzione (UAC-16)', () => {
  it('S, voto, C/E/B e punteggio per area', () => {
    const paper = composeExam(7, FULL);
    const qs: Question[] = paper.entries.map((e) => {
      const kind = entryKind(e.id, bankById)!;
      const k = kindById(kind)!;
      return {
        id: e.id,
        kind,
        lesson: k.lesson,
        topic: k.topic,
        difficulty: 2,
        stem: 's',
        options: ['a', 'b', 'c', 'd', 'e'],
        correct: 0,
        explanation: 'e',
        notes: [],
        generated: e.id.startsWith('gen:'),
      };
    });
    let s = createSession(paper, SETTINGS, 0);
    // 30 corrette, 6 errate, 12 vuote → S = 54.
    for (let i = 0; i < 36; i++) {
      s = goTo(s, i, i);
      s = answer(s, i < 30 ? 0 : 1, i);
    }
    s = submit(s, 100);
    const res = gradeSession(s, qs);
    expect(res.summary.correct).toBe(30);
    expect(res.summary.wrong).toBe(6);
    expect(res.summary.blank).toBe(12);
    expect(res.summary.score).toBe(54);
    expect(res.summary.grade).toBeCloseTo(18 + (6 * 12) / 54, 10);
    expect(res.areas.map((a) => a.area)).toEqual(EXAM_QUOTAS.map((q) => q.area));
    expect(res.areas.reduce((a, x) => a + x.score, 0)).toBe(54);
    expect(res.areas.reduce((a, x) => a + x.max, 0)).toBe(96);
    expect(res.areas[0]).toMatchObject({ questions: 12, correct: 12, score: 24, max: 24 });
  });
});
