import { describe, expect, it } from 'vitest';
import { rng } from './rng';
import {
  avgRotationMs,
  diskSchedule,
  dmaBreakEvenBytes,
  effectiveRateMBs,
  enduranceYears,
  interruptCpuPct,
  iops,
  ioTimeMs,
  pioCycles,
  pollingCpuPct,
  pollingWastePct,
  pollVsInterrupt,
  queueDepthFor,
  tbw,
  transferMs,
  waf,
  wafFromBlock,
  type DiskAlgo,
} from './storage-dev';

describe('I/O: polling, interrupt, PIO/DMA', () => {
  it('costo del polling e degli interrupt', () => {
    expect(pollingCpuPct(100_000, 500, 2e9)).toBeCloseTo(2.5, 9);
    expect(interruptCpuPct(20_000, 3000, 3e9)).toBeCloseTo(2, 9);
  });
  it('PIO e break-even del DMA', () => {
    expect(pioCycles(4096, 4, 2)).toBe(2048);
    expect(dmaBreakEvenBytes(2048, 4, 2)).toBe(4096);
    // sotto il break-even PIO costa meno, sopra DMA
    expect(pioCycles(1024, 4, 2)).toBeLessThan(2048);
    expect(pioCycles(8192, 4, 2)).toBeGreaterThan(2048);
  });
  it('spreco da polling e scelta', () => {
    expect(pollingWastePct(12, 8)).toBeCloseTo(40, 9);
    expect(pollVsInterrupt(50, 8)).toEqual({ best: 'interrupt', savedUs: 42 });
    expect(pollVsInterrupt(3, 8)).toEqual({ best: 'polling', savedUs: 5 });
  });
});

describe('HDD', () => {
  it('rotazione e trasferimento', () => {
    expect(avgRotationMs(6000)).toBe(5);
    expect(avgRotationMs(15000)).toBe(2);
    expect(transferMs(64, 160)).toBeCloseTo(0.4, 9);
  });
  it('T_I/O e velocità effettiva', () => {
    const t = ioTimeMs(5, 6000, 100, 200); // 5 + 5 + 0.5
    expect(t).toBeCloseTo(10.5, 9);
    expect(effectiveRateMBs(100, t)).toBeCloseTo(100 / 10.5, 9);
  });
});

describe('scheduling del disco', () => {
  const reqs = [10, 60, 30, 80, 20];
  const run = (a: DiskAlgo, dir: 'up' | 'down' = 'up') => diskSchedule(a, 50, dir, reqs, 99);
  it('riferimento direzione crescente', () => {
    expect(run('fcfs').total).toBe(230);
    expect(run('sstf').total).toBe(100);
    expect(run('sstf').order).toEqual([60, 80, 30, 20, 10]);
    expect(run('scan').total).toBe(138);
    expect(run('scan').order).toEqual([60, 80, 30, 20, 10]);
    expect(run('cscan').total).toBe(178);
    expect(run('cscan').jump).toBe(99);
    expect(run('cscan').order).toEqual([60, 80, 10, 20, 30]);
    expect(run('look').total).toBe(100);
    expect(run('clook').total).toBe(120);
    expect(run('clook').jump).toBe(70);
  });
  it('riferimento direzione decrescente', () => {
    expect(run('scan', 'down').total).toBe(130);
    expect(run('scan', 'down').order).toEqual([30, 20, 10, 60, 80]);
    expect(run('cscan', 'down').total).toBe(188);
    expect(run('cscan', 'down').order).toEqual([30, 20, 10, 80, 60]);
    expect(run('look', 'down').total).toBe(110);
    expect(run('clook', 'down').total).toBe(130);
  });
  it('SSTF: a parità vince il cilindro minore', () => {
    expect(diskSchedule('sstf', 50, 'up', [60, 40], 99).order).toEqual([40, 60]);
  });
  it('proprietà: ogni richiesta servita una sola volta, totali coerenti (UAC-6)', () => {
    const r = rng(7);
    const algos: DiskAlgo[] = ['fcfs', 'sstf', 'scan', 'cscan', 'look', 'clook'];
    for (let i = 0; i < 300; i++) {
      const max = r.pick([99, 199]);
      const n = r.int(1, 9);
      const set = new Set<number>();
      while (set.size < n) set.add(r.int(0, max));
      const rq = r.shuffle([...set]);
      const head = r.int(0, max);
      const dir = r.pick(['up', 'down'] as const);
      const res: Record<string, ReturnType<typeof diskSchedule>> = {};
      for (const a of algos) {
        const x = diskSchedule(a, head, dir, rq, max);
        res[a] = x;
        expect([...x.order].sort((p, q) => p - q)).toEqual([...rq].sort((p, q) => p - q));
        for (const s of x.path) {
          expect(s.pos).toBeGreaterThanOrEqual(0);
          expect(s.pos).toBeLessThanOrEqual(max);
        }
      }
      expect(res.look!.total).toBeLessThanOrEqual(res.scan!.total);
      expect(res.clook!.total).toBeLessThanOrEqual(res.cscan!.total);
    }
  });
});

describe('SSD', () => {
  it('WAF', () => {
    expect(wafFromBlock(128, 96)).toBe(4);
    expect(wafFromBlock(64, 0)).toBe(1);
    expect(() => wafFromBlock(64, 64)).toThrow();
    expect(waf(300, 100)).toBe(3);
  });
  it('endurance e TBW', () => {
    // 1000 cicli × 500 GB / (100 GB/giorno × 2 × 365)
    expect(enduranceYears(1000, 500, 100, 2)).toBeCloseTo(500000 / 73000, 9);
    expect(tbw(3000, 1000, 3)).toBe(1000);
  });
  it('IOPS e queue depth', () => {
    expect(iops(1, 100)).toBe(10000);
    expect(iops(8, 100)).toBe(80000);
    expect(iops(64, 100, 90000)).toBe(90000);
    expect(queueDepthFor(80000, 100)).toBe(8);
    expect(queueDepthFor(85000, 100)).toBe(9);
  });
});
