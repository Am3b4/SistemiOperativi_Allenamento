import { describe, expect, it } from 'vitest';
import { KINDS, kindById, kindsOfLesson } from './kinds';
import { EXAM, EXAM_QUOTAS, EXAM_SECTIONS, sectionOfArea } from './exam';
import { LESSONS, TOPICS } from './topics';

describe('content/kinds', () => {
  it('ha ID univoci con prefisso coerente', () => {
    const ids = KINDS.map((k) => k.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[a-z0-9]+\.[a-z]+$/);
  });

  it('ogni tipologia punta a lezione e argomento esistenti e coerenti', () => {
    for (const k of KINDS) {
      const lesson = LESSONS.find((l) => l.id === k.lesson);
      const topic = TOPICS.find((t) => t.id === k.topic);
      expect(lesson, k.id).toBeDefined();
      expect(topic, k.id).toBeDefined();
      expect(topic!.lessons, k.id).toContain(k.lesson);
      expect(topic!.area, k.id).toBe(lesson!.area);
      expect(k.examArea).toBe(lesson!.area);
    }
  });

  it('ogni lezione disponibile ha almeno una tipologia di teoria', () => {
    for (const l of LESSONS.filter((x) => x.available)) {
      const ks = kindsOfLesson(l.id);
      expect(
        ks.some((k) => k.mode === 'teoria'),
        l.id,
      ).toBe(true);
    }
  });

  it('kindById trova le tipologie', () => {
    expect(kindById('sched.rr')?.mode).toBe('generatore');
    expect(kindById('inesistente')).toBeUndefined();
  });
});

describe('content/exam', () => {
  it('le quote coprono 48 domande e tutte le lezioni delle Parti 1–4 una sola volta', () => {
    expect(EXAM_QUOTAS.reduce((s, q) => s + q.questions, 0)).toBe(EXAM.questions);
    const lessons = EXAM_QUOTAS.flatMap((q) => q.lessons);
    expect(new Set(lessons).size).toBe(lessons.length);
    expect([...lessons].sort()).toEqual(
      LESSONS.filter((l) => l.available && l.area !== 'avanzati')
        .map((l) => l.id)
        .sort(),
    );
    for (const q of EXAM_QUOTAS) {
      for (const l of q.lessons) expect(LESSONS.find((x) => x.id === l)!.area).toBe(q.area);
      expect(q.generated[0]).toBeLessThanOrEqual(q.generated[1]);
      expect(q.generated[1]).toBeLessThanOrEqual(q.questions);
    }
  });

  it('4 sezioni da 12 domande che coprono tutte le aree della prova', () => {
    expect(EXAM_SECTIONS.flatMap((s) => s.areas)).toEqual(EXAM_QUOTAS.map((q) => q.area));
    for (const s of EXAM_SECTIONS) {
      const n = EXAM_QUOTAS.filter((q) => s.areas.includes(q.area));
      expect(
        n.reduce((a, q) => a + q.questions, 0),
        s.title,
      ).toBe(12);
    }
    expect(sectionOfArea('memoria')).toBe(1);
    expect(sectionOfArea('avanzati')).toBe(-1);
    expect(sectionOfArea(undefined)).toBe(-1);
  });

  it('pochi calcoli brevi (6–10 su 48), da generatori esistenti della stessa area', () => {
    expect(EXAM_QUOTAS.reduce((s, q) => s + q.generated[0], 0)).toBe(6);
    expect(EXAM_QUOTAS.reduce((s, q) => s + q.generated[1], 0)).toBe(10);
    for (const q of EXAM_QUOTAS) {
      const kinds = Object.keys(q.generators);
      expect(kinds.length * EXAM.maxPerGeneratorKind).toBeGreaterThanOrEqual(q.generated[1]);
      for (const id of kinds) {
        expect(kindById(id)?.mode, id).toBe('generatore');
        expect(kindById(id)!.examArea, id).toBe(q.area);
        expect(q.generators[id]!.length, id).toBeGreaterThan(0);
      }
    }
  });
});
