import { describe, expect, it } from 'vitest';
import type { BankItem } from '../engine/question';
import { rng } from '../engine/rng';
import type { Attempt } from '../storage/attempts';
import { SPRINT_SIZE, sprintKinds, sprintPlan } from './sprint';

const mk = (kind: string, ok: boolean): Attempt => ({
  qid: `b:x:${kind}`,
  kind,
  lesson: '2.2',
  outcome: ok ? 'correct' : 'wrong',
  ms: 1,
  ts: 1,
  mode: 'allenamento',
});
const rep = (kind: string, n: number, correct: number) =>
  Array.from({ length: n }, (_, i) => mk(kind, i < correct));

const AVAILABLE = ['a.k', 'b.k', 'c.k', 'd.k', 'e.k', 'f.k'];

const item = (kind: string, n: number): BankItem => ({
  id: `b:${kind}:${n}`,
  kind,
  difficulty: 1,
  stem: 's',
  answer: 'a',
  distractors: ['b', 'c', 'd', 'e'],
  explanation: 'e',
});

describe('Sprint (UAC-25)', () => {
  it('3 tipologie più deboli con almeno 5 tentativi', () => {
    const data = [
      ...rep('a.k', 5, 4),
      ...rep('b.k', 5, 1),
      ...rep('c.k', 6, 3),
      ...rep('d.k', 4, 0), // troppo pochi tentativi
      ...rep('e.k', 10, 2),
      ...rep('zzz.k', 9, 0), // non disponibile
    ];
    const s = sprintKinds(data, AVAILABLE, rng(1));
    // b.k ed e.k al 20%: prima quella con più tentativi.
    expect(s).toEqual({ kinds: ['e.k', 'b.k', 'c.k'], fromData: 3 });
  });

  it('senza dati: 3 tipologie casuali distinte; con dati parziali si completa a caso', () => {
    for (let seed = 0; seed < 30; seed++) {
      const s = sprintKinds([], AVAILABLE, rng(seed));
      expect(s.fromData).toBe(0);
      expect(new Set(s.kinds).size).toBe(3);
      expect(s.kinds.every((k) => AVAILABLE.includes(k))).toBe(true);
      const p = sprintKinds(rep('f.k', 5, 0), AVAILABLE, rng(seed));
      expect(p.fromData).toBe(1);
      expect(p.kinds[0]).toBe('f.k');
      expect(new Set(p.kinds).size).toBe(3);
    }
    // Le scelte casuali variano col seed.
    const seen = new Set(
      Array.from({ length: 30 }, (_, s) => sprintKinds([], AVAILABLE, rng(s)).kinds.join()),
    );
    expect(seen.size).toBeGreaterThan(5);
  });

  it('10 domande a turno; banca senza ripetizioni finché possibile', () => {
    const bank = [1, 2, 3]
      .map((n) => item('a.k', n))
      .concat([1, 2, 3, 4, 5].map((n) => item('c.k', n)));
    const plan = sprintPlan(['a.k', 'g.k', 'c.k'], bank, (k) => k === 'g.k', rng(3));
    expect(plan).toHaveLength(SPRINT_SIZE);
    const kinds = plan.map((p) => (p.type === 'gen' ? p.kind : p.item.kind));
    expect(kinds).toEqual(['a.k', 'g.k', 'c.k', 'a.k', 'g.k', 'c.k', 'a.k', 'g.k', 'c.k', 'a.k']);
    const aIds = plan.flatMap((p) =>
      p.type === 'bank' && p.item.kind === 'a.k' ? [p.item.id] : [],
    );
    expect(new Set(aIds.slice(0, 3)).size).toBe(3);
    const cIds = plan.flatMap((p) =>
      p.type === 'bank' && p.item.kind === 'c.k' ? [p.item.id] : [],
    );
    expect(new Set(cIds).size).toBe(3);
  });

  it('tipologie senza quesiti vengono ignorate', () => {
    expect(sprintPlan(['x.k'], [], () => false, rng(1))).toEqual([]);
    const plan = sprintPlan(['x.k', 'g.k'], [], (k) => k === 'g.k', rng(1));
    expect(plan.every((p) => p.type === 'gen' && p.kind === 'g.k')).toBe(true);
  });
});
