// UAC-1: punteggio e voto.
import { describe, expect, it } from 'vitest';
import {
  examDurationMs,
  formatGrade,
  grade,
  rescaleScore,
  score,
  summarize,
  type Outcome,
} from './scoring';

const outcomes = (c: number, e: number, b: number): Outcome[] => [
  ...Array<Outcome>(c).fill('correct'),
  ...Array<Outcome>(e).fill('wrong'),
  ...Array<Outcome>(b).fill('blank'),
];

describe('score/grade', () => {
  it('S = 2C − E', () => {
    expect(score(48, 0)).toBe(96);
    expect(score(0, 48)).toBe(-48);
    expect(score(30, 10)).toBe(50);
  });

  it('INS sotto soglia, 18 alla soglia, 24 al massimo (T = 42 di default)', () => {
    expect(grade(41)).toBe('INS');
    expect(grade(42)).toBe(18);
    expect(grade(96)).toBe(24);
    expect(grade(69)).toBeCloseTo(21, 10);
    expect(grade(50, 50)).toBe(18);
    expect(grade(49, 50)).toBe('INS');
    expect(() => grade(10, 96)).toThrow();
  });

  it('tutte le combinazioni C/E/B con S = 42 danno 18', () => {
    // C da 21 a 30, E = 2C − 42, B = 48 − C − E (B ≥ 0).
    let n = 0;
    for (let c = 21; c <= 48; c++) {
      const e = 2 * c - 42;
      const b = 48 - c - e;
      if (b < 0) break;
      const s = summarize(outcomes(c, e, b));
      expect(s.score).toBe(42);
      expect(s.grade).toBe(18);
      n++;
    }
    expect(n).toBe(10);
  });
});

describe('summarize e DSA', () => {
  it('conteggi, percentuale e arrotondamento', () => {
    const s = summarize(outcomes(40, 4, 4));
    expect([s.correct, s.wrong, s.blank, s.total, s.score]).toEqual([40, 4, 4, 48, 76]);
    expect(s.grade).toBeCloseTo(18 + (6 * 34) / 54, 10);
    expect(s.roundedGrade).toBe(22);
    expect(s.percent).toBeCloseTo(83.333, 2);
    expect(formatGrade(s.grade)).toBe('21.78');
    expect(formatGrade('INS')).toBe('INS');
    expect(summarize(outcomes(10, 0, 38)).roundedGrade).toBeNull();
  });

  it('prova ridotta: S riproporzionato su 96', () => {
    expect(rescaleScore(72, 36)).toBe(96);
    const s = summarize(outcomes(36, 0, 0));
    expect(s.score).toBe(72);
    expect(s.scaledScore).toBe(96);
    expect(s.grade).toBe(24);
    expect(summarize(outcomes(18, 0, 18)).scaledScore).toBe(48);
  });

  it('tempo extra', () => {
    expect(examDurationMs()).toBe(1_800_000);
    expect(examDurationMs(30)).toBe(2_340_000);
    expect(examDurationMs(-10)).toBe(1_800_000);
  });
});
