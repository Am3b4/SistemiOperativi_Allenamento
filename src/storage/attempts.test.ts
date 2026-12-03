import { describe, expect, it } from 'vitest';
import { isAttempt, listAttempts, recordAttempt, statsBy, type Attempt } from './attempts';
import { memoryStore } from './kv';

const base: Attempt = {
  qid: 'gen:sched.rr:1:2',
  kind: 'sched.rr',
  lesson: '2.2',
  outcome: 'correct',
  ms: 1000,
  ts: 1,
  mode: 'allenamento',
};

describe('attempts', () => {
  it('salva e rilegge in ordine di tempo, scartando record non validi', async () => {
    const store = memoryStore();
    await recordAttempt({ ...base, ts: 30 }, store);
    await recordAttempt({ ...base, ts: 10, outcome: 'wrong' }, store);
    await recordAttempt({ ...base, ts: 10, outcome: 'blank' }, store);
    await store.set('attempts', 'zzz', { qid: 1 });
    const list = await listAttempts(store);
    expect(list.map((a) => a.ts)).toEqual([10, 10, 30]);
    expect(list).toHaveLength(3);
  });

  it('isAttempt', () => {
    expect(isAttempt(base)).toBe(true);
    expect(isAttempt({ ...base, outcome: 'boh' })).toBe(false);
    expect(isAttempt({ ...base, ms: Number.NaN })).toBe(false);
    expect(isAttempt(null)).toBe(false);
  });

  it('statsBy aggrega per tipologia', () => {
    const s = statsBy(
      [
        base,
        { ...base, outcome: 'wrong', ms: 3000 },
        { ...base, kind: 'sched.fcfs', outcome: 'blank' },
      ],
      (a) => a.kind,
    );
    expect(s.get('sched.rr')).toEqual({
      attempts: 2,
      correct: 1,
      wrong: 1,
      blank: 0,
      accuracy: 0.5,
      avgMs: 2000,
    });
    expect(s.get('sched.fcfs')?.blank).toBe(1);
  });
});
