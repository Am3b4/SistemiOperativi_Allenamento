import { describe, expect, it } from 'vitest';
import { rng } from './rng';
import { IDLE, schedule, type Policy, type Proc } from './scheduling';

const gantt = (r: ReturnType<typeof schedule>) =>
  r.timeline.map((s) => `${s.pid}:${s.start}-${s.end}`).join(' ');
const col = (
  r: ReturnType<typeof schedule>,
  k: 'completion' | 'waiting' | 'turnaround' | 'response',
) => r.metrics.map((m) => m[k]);

const p = (id: string, arrival: number, ...bursts: number[]): Proc => ({ id, arrival, bursts });

describe('FCFS', () => {
  it('con CPU idle tra gli arrivi (calcolo a mano)', () => {
    const r = schedule([p('P1', 2, 4), p('P2', 0, 3), p('P3', 5, 2), p('P4', 12, 1)], {
      policy: 'fcfs',
    });
    expect(gantt(r)).toBe('P2:0-3 P1:3-7 P3:7-9 idle:9-12 P4:12-13');
    expect(col(r, 'completion')).toEqual([7, 3, 9, 13]);
    expect(col(r, 'turnaround')).toEqual([5, 3, 4, 1]);
    expect(col(r, 'waiting')).toEqual([1, 0, 2, 0]);
    expect(col(r, 'response')).toEqual([1, 0, 2, 0]);
    expect(r.avg.waiting).toBeCloseTo(0.75);
    expect(r.avg.turnaround).toBeCloseTo(3.25);
  });
});

describe('SJF non preemptive', () => {
  it('sceglie il burst minore al rilascio della CPU', () => {
    const r = schedule([p('P1', 0, 7), p('P2', 1, 2), p('P3', 2, 1), p('P4', 3, 2)], {
      policy: 'sjf',
    });
    expect(gantt(r)).toBe('P1:0-7 P3:7-8 P2:8-10 P4:10-12');
    expect(col(r, 'completion')).toEqual([7, 10, 8, 12]);
    expect(col(r, 'waiting')).toEqual([0, 7, 5, 7]);
    expect(r.avg.waiting).toBeCloseTo(4.75);
  });
});

describe('SRTF', () => {
  it('prelaziona solo con resto strettamente minore', () => {
    const r = schedule([p('P1', 0, 6), p('P2', 1, 2), p('P3', 2, 1), p('P4', 3, 3)], {
      policy: 'srtf',
    });
    expect(gantt(r)).toBe('P1:0-1 P2:1-3 P3:3-4 P4:4-7 P1:7-12');
    expect(col(r, 'completion')).toEqual([12, 3, 4, 7]);
    expect(col(r, 'turnaround')).toEqual([12, 2, 2, 4]);
    expect(col(r, 'waiting')).toEqual([6, 0, 1, 1]);
    expect(col(r, 'response')).toEqual([0, 0, 1, 1]);
    expect(r.avg.waiting).toBeCloseTo(2);
  });
});

describe('Round Robin', () => {
  const procs = [p('P1', 0, 5), p('P2', 1, 4), p('P3', 3, 2)];
  it('arrivo all’istante di prelazione: entra prima del prelazionato', () => {
    const r = schedule(procs, { policy: 'rr', quantum: 3 });
    expect(gantt(r)).toBe('P1:0-3 P2:3-6 P3:6-8 P1:8-10 P2:10-11');
    expect(col(r, 'completion')).toEqual([10, 11, 8]);
    expect(col(r, 'waiting')).toEqual([5, 6, 3]);
    expect(col(r, 'response')).toEqual([0, 2, 3]);
    expect(r.avg.waiting).toBeCloseTo(14 / 3);
  });
  it('ordine opposto (prelazionato prima): risultato diverso', () => {
    const r = schedule(procs, { policy: 'rr', quantum: 3, rrPreemptedFirst: true });
    expect(gantt(r)).toBe('P1:0-3 P2:3-6 P1:6-8 P3:8-10 P2:10-11');
  });
  it('burst più corto del quanto: passa subito al successivo', () => {
    const r = schedule([p('A', 0, 2), p('B', 0, 5)], { policy: 'rr', quantum: 4 });
    expect(gantt(r)).toBe('A:0-2 B:2-7');
  });
  it('richiede un quanto valido', () => {
    expect(() => schedule(procs, { policy: 'rr' })).toThrow('Quanto');
  });
});

describe('burst CPU–I/O', () => {
  it('FCFS con I/O e CPU idle', () => {
    const r = schedule([p('P1', 0, 2, 4, 1), p('P2', 1, 1), p('P3', 10, 2)], { policy: 'fcfs' });
    expect(gantt(r)).toBe('P1:0-2 P2:2-3 idle:3-6 P1:6-7 idle:7-10 P3:10-12');
    expect(col(r, 'completion')).toEqual([7, 3, 12]);
    expect(col(r, 'turnaround')).toEqual([7, 2, 2]);
    expect(col(r, 'waiting')).toEqual([0, 1, 0]);
    expect(r.metrics[0]).toMatchObject({ cpu: 3, io: 4 });
  });
  it('spareggio: a pari istante i nuovi arrivi precedono i rientri da I/O', () => {
    const r = schedule([p('P1', 0, 1, 2, 2), p('P2', 3, 3)], { policy: 'fcfs' });
    expect(gantt(r)).toBe('P1:0-1 idle:1-3 P2:3-6 P1:6-8');
    expect(col(r, 'waiting')).toEqual([3, 0]);
  });
});

describe('proprietà', () => {
  it('lavoro totale, nessuna sovrapposizione, attese non negative', () => {
    const g = rng(7);
    const policies: Policy[] = ['fcfs', 'sjf', 'srtf', 'rr'];
    for (let it = 0; it < 300; it++) {
      const n = g.int(1, 6);
      const procs: Proc[] = Array.from({ length: n }, (_, i) => {
        const k = g.int(0, 2);
        const bursts = [g.int(1, 6)];
        for (let j = 0; j < k; j++) bursts.push(g.int(1, 5), g.int(1, 6));
        return p(`P${i + 1}`, g.int(0, 8), ...bursts);
      });
      const policy = policies[it % 4]!;
      const r = schedule(procs, { policy, quantum: g.int(1, 4) });
      let t = 0;
      for (const s of r.timeline) {
        expect(s.start).toBe(t);
        expect(s.end).toBeGreaterThan(s.start);
        t = s.end;
      }
      const busy = r.timeline
        .filter((s) => s.pid !== IDLE)
        .reduce((a, s) => a + s.end - s.start, 0);
      const cpu = r.metrics.reduce((a, m) => a + m.cpu, 0);
      expect(busy).toBe(cpu);
      for (const m of r.metrics) {
        expect(m.waiting).toBeGreaterThanOrEqual(0);
        expect(m.response).toBeGreaterThanOrEqual(0);
        expect(m.completion).toBeGreaterThanOrEqual(m.arrival + m.cpu + m.io);
      }
    }
  });
  it('rifiuta input non valido', () => {
    expect(() => schedule([], { policy: 'fcfs' })).toThrow();
    expect(() => schedule([p('A', 0, 1, 2)], { policy: 'fcfs' })).toThrow();
    expect(() => schedule([p('A', 0, 0)], { policy: 'fcfs' })).toThrow();
  });
});
