// UAC-13/UAC-17 con i contenuti reali e helper della pagina Simulazione.
import { describe, expect, it } from 'vitest';
import { loadBanks } from '../../content/bank';
import { EXAM, EXAM_QUOTAS } from '../../content/exam';
import { kindById } from '../../content/kinds';
import { composeExam } from '../engine/exam';
import { hasGenerator } from '../generators';
import {
  cleanPrefs,
  formatClock,
  materialize,
  parseSharedSeed,
  settingsFromPrefs,
  sharedHash,
  timerAnnouncement,
} from './exam';

describe('prova con i contenuti reali', () => {
  it('48 domande distinte, tutte materializzabili, stesso seed ⇒ stessa prova (UAC-17)', async () => {
    const bank = await loadBanks();
    const byId = new Map(bank.map((b) => [b.id, b]));
    for (const seed of [1, 2024, 4294967295]) {
      const a = composeExam(seed, { bank, hasGenerator });
      // "Altro browser": banca caricata in ordine diverso.
      const b = composeExam(seed, { bank: [...bank].reverse(), hasGenerator });
      expect(a.entries).toHaveLength(EXAM.questions);
      expect(new Set(a.entries.map((e) => e.id)).size).toBe(EXAM.questions);
      const qa = a.entries.map((e) => materialize(e, byId));
      const qb = b.entries.map((e) => materialize(e, byId));
      expect(qa.every((q) => q !== null)).toBe(true);
      expect(qb.map((q) => [q!.id, q!.options])).toEqual(qa.map((q) => [q!.id, q!.options]));
      const areas = new Set(qa.map((q) => kindById(q!.kind)!.examArea));
      expect([...areas].sort()).toEqual([
        'concorrenza',
        'cpu',
        'fondamenti',
        'memoria',
        'persistenza',
      ]);
    }
  });

  it('con tutte le aree delle Parti 1–4 la prova rispetta le quote di content/exam.ts (UAC-13)', async () => {
    const bank = await loadBanks();
    const byId = new Map(bank.map((b) => [b.id, b]));
    for (let seed = 1; seed <= 30; seed++) {
      const qs = composeExam(seed * 7919, { bank, hasGenerator }).entries.map((e) =>
        materialize(e, byId)!,
      );
      for (const quota of EXAM_QUOTAS) {
        const inArea = qs.filter((q) => kindById(q.kind)!.examArea === quota.area);
        const gen = inArea.filter((q) => q.generated).length;
        expect(inArea, `${quota.area} seed ${seed}`).toHaveLength(quota.questions);
        expect(gen, `${quota.area} seed ${seed}`).toBeGreaterThanOrEqual(quota.generated[0]);
        expect(gen, `${quota.area} seed ${seed}`).toBeLessThanOrEqual(quota.generated[1]);
      }
    }
  });
});

describe('helper', () => {
  it('formatClock e annunci a 5′ e 1′', () => {
    expect(formatClock(50 * 60_000)).toBe('50:00');
    expect(formatClock(59_001)).toBe('01:00');
    expect(formatClock(-5)).toBe('00:00');
    expect(timerAnnouncement(300_400, 299_900)).toMatch(/5 minuti/);
    expect(timerAnnouncement(60_200, 59_700)).toMatch(/1 minuto/);
    expect(timerAnnouncement(200_000, 199_500)).toBeNull();
  });

  it('preferenze e impostazioni', () => {
    expect(cleanPrefs({ threshold: 200, dsa: 'boh', extraPercent: -3 })).toEqual({
      threshold: 95,
      dsa: 'nessuna',
      extraPercent: 0,
    });
    const p = cleanPrefs({ threshold: 40, dsa: 'ridotta' });
    expect(settingsFromPrefs(p, false).size).toBe(36);
    expect(settingsFromPrefs(p, true).size).toBe(48);
    expect(settingsFromPrefs({ ...p, dsa: 'tempo' }, false).extraPercent).toBe(30);
  });

  it('seed condiviso', () => {
    expect(parseSharedSeed('123')).toBe(123);
    expect(parseSharedSeed('4294967296')).toBeNull();
    expect(parseSharedSeed('-1')).toBeNull();
    expect(parseSharedSeed(undefined)).toBeNull();
    expect(sharedHash(42)).toBe('#/simulazione/condivisa/42');
  });
});
