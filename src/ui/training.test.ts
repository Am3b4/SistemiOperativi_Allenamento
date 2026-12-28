// UAC-12 (parte automatica): filtri dell'Allenamento e scelta dei quesiti.
import { describe, expect, it } from 'vitest';
import type { BankItem } from '../engine/question';
import { rng } from '../engine/rng';
import {
  ALL,
  availableKinds,
  availableLessons,
  buildPool,
  DEFAULT_FILTER,
  filterFromRoute,
  pickNext,
  routeFromFilter,
  selectedKinds,
  type Availability,
} from './training';

const av: Availability = {
  bankLessons: ['2.2'],
  hasGenerator: (k) => k === 'sched.rr' || k === 'sched.fcfs',
};

const item = (n: number, difficulty: 1 | 2 | 3): BankItem => ({
  id: `b:2.2:${String(n).padStart(3, '0')}`,
  kind: 'sched.teoria',
  difficulty,
  stem: `Domanda ${n}`,
  answer: 'a',
  distractors: ['b', 'c', 'd', 'e'],
  explanation: 'x',
});

describe('filtri', () => {
  it('solo lezioni e tipologie con contenuti', () => {
    expect(availableLessons(av).map((l) => l.id)).toEqual(['2.2']);
    expect(availableKinds('2.2', av).map((k) => k.id)).toEqual([
      'sched.teoria',
      'sched.fcfs',
      'sched.rr',
    ]);
    expect(availableKinds('1.1', av)).toEqual([]);
  });

  it('teoria / esercizi / multi-selezione', () => {
    const f = { ...DEFAULT_FILTER, lesson: '2.2' };
    expect(selectedKinds({ ...f, type: 'teoria' }, av).map((k) => k.id)).toEqual(['sched.teoria']);
    expect(selectedKinds({ ...f, type: 'esercizi' }, av).map((k) => k.id)).toEqual([
      'sched.fcfs',
      'sched.rr',
    ]);
    expect(selectedKinds({ ...f, kinds: ['sched.rr'] }, av).map((k) => k.id)).toEqual(['sched.rr']);
  });

  it('URL ↔ filtro', () => {
    const f = filterFromRoute(['2.2', 'sched.rr,sched.fcfs,xxx'], 'd=3&t=esercizi');
    expect(f).toEqual({
      lesson: '2.2',
      kinds: ['sched.rr', 'sched.fcfs'],
      difficulty: 3,
      type: 'esercizi',
    });
    expect(routeFromFilter(f)).toBe('#/allenamento/2.2/sched.rr,sched.fcfs?d=3&t=esercizi');
    expect(filterFromRoute(['9.9'])).toEqual(DEFAULT_FILTER);
    expect(routeFromFilter(DEFAULT_FILTER)).toBe('#/allenamento');
    expect(filterFromRoute(['2.2', 'arch.cache']).kinds).toEqual([]);
    expect(routeFromFilter({ ...DEFAULT_FILTER, kinds: ['sched.rr'] })).toBe(
      `#/allenamento/${ALL}/sched.rr`,
    );
  });
});

describe('pool e scelta', () => {
  const bank = [item(1, 1), item(2, 2), item(3, 2)];

  it('filtra per difficoltà e alterna tipologie', () => {
    const f = { ...DEFAULT_FILTER, lesson: '2.2', difficulty: 2 as const };
    const pool = buildPool(f, av, bank);
    expect(pool.bank.get('sched.teoria')?.map((x) => x.id)).toEqual(['b:2.2:002', 'b:2.2:003']);
    expect(pool.genKinds).toEqual(['sched.fcfs', 'sched.rr']);
    const r = rng(1);
    const seen = new Set<string>();
    for (let i = 0; i < 100; i++) {
      const p = pickNext(pool, r, 2)!;
      seen.add(p.type === 'bank' ? p.item.kind : p.kind);
      if (p.type === 'gen') expect(p.difficulty).toBe(2);
    }
    expect(seen.size).toBe(3);
  });

  it('evita i quesiti recenti finché possibile', () => {
    const pool = buildPool({ ...DEFAULT_FILTER, lesson: '2.2', type: 'teoria' }, av, bank);
    const r = rng(5);
    for (let i = 0; i < 30; i++) {
      const p = pickNext(pool, r, 0, ['b:2.2:001', 'b:2.2:002'])!;
      expect(p.type === 'bank' && p.item.id).toBe('b:2.2:003');
    }
  });

  it('pool vuoto ⇒ null', () => {
    const pool = buildPool({ ...DEFAULT_FILTER, lesson: '1.1' }, av, bank);
    expect(pickNext(pool, rng(1), 0)).toBeNull();
  });
});
