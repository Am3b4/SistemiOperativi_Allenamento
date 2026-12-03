import { describe, expect, it } from 'vitest';
import { rng } from './rng';
import {
  REPL_POLICIES,
  beladyAnomaly,
  distinctPages,
  eat,
  maxFaultRate,
  pFromOneIn,
  pFromPercent,
  simulate,
  toNs,
} from './replacement';

describe('simulate: casi di riferimento', () => {
  it('FIFO = LRU = 6 e OPT = 4 su 1,2,3,4,1,2 con 3 frame', () => {
    const refs = [1, 2, 3, 4, 1, 2];
    expect(simulate(refs, 3, 'fifo').faults).toBe(6);
    expect(simulate(refs, 3, 'lru').faults).toBe(6);
    const opt = simulate(refs, 3, 'opt');
    expect(opt.faults).toBe(4);
    expect(opt.hits).toBe(2);
    expect(opt.steps[3]!.victim).toBe(3);
    expect(opt.finalSet).toEqual([1, 2, 4]);
  });

  it('LRU e FIFO differiscono su 1,2,3,1,4,1', () => {
    const refs = [1, 2, 3, 1, 4, 1];
    const fifo = simulate(refs, 3, 'fifo');
    const lru = simulate(refs, 3, 'lru');
    expect(fifo.faults).toBe(5);
    expect(fifo.steps[4]!.victim).toBe(1);
    expect(lru.faults).toBe(4);
    expect(lru.steps[4]!.victim).toBe(2);
    expect(lru.finalFrames).toEqual([1, 4, 3]);
  });

  it('OPT a parità sfratta la pagina caricata da più tempo', () => {
    const r = simulate([5, 6, 7, 8], 3, 'opt');
    expect(r.steps[3]!.victim).toBe(5);
    expect(r.finalFrames).toEqual([8, 6, 7]);
  });

  it('Clock: bit a 1 al caricamento, lancetta da 0, avanza dopo il rimpiazzo', () => {
    const r = simulate([1, 2, 3, 1, 4, 5], 3, 'clock');
    const s4 = r.steps[4]!; // giro completo di azzeramenti, vittima = frame 0 (pagina 1)
    expect(s4.victim).toBe(1);
    expect(s4.frames).toEqual([4, 2, 3]);
    expect(s4.useBits).toEqual([1, 0, 0]);
    expect(s4.hand).toBe(1);
    const s5 = r.steps[5]!; // frame 1 ha bit 0: vittima pagina 2
    expect(s5.victim).toBe(2);
    expect(s5.frames).toEqual([4, 5, 3]);
    expect(s5.hand).toBe(2);
  });

  it('Clock: un hit imposta il bit e salva la pagina dal rimpiazzo', () => {
    // dopo 1,2,3,4 (vittima 1, lancetta su frame 1, bit [1,0,0]) il riferimento a 2 è hit: bit[1]=1
    const r = simulate([1, 2, 3, 4, 2, 5], 3, 'clock');
    expect(r.steps[4]!.hit).toBe(true);
    expect(r.steps[4]!.useBits).toEqual([1, 1, 0]);
    // 5: frame 1 bit 1 → azzerato; frame 2 bit 0 → vittima pagina 3
    expect(r.steps[5]!.victim).toBe(3);
    expect(r.steps[5]!.frames).toEqual([4, 2, 5]);
  });

  it('i fault di riempimento contano; frame vuoti in ordine', () => {
    const r = simulate([7, 8], 4, 'fifo');
    expect(r.faults).toBe(2);
    expect(r.finalFrames).toEqual([7, 8, null, null]);
    expect(r.steps[0]!.victim).toBeNull();
  });

  it('stringa vuota e input non validi', () => {
    expect(simulate([], 3, 'lru').faults).toBe(0);
    expect(() => simulate([1], 0, 'fifo')).toThrow();
    expect(() => simulate([1.5], 2, 'fifo')).toThrow();
  });
});

describe('Belady', () => {
  const classic = [1, 2, 3, 4, 1, 2, 5, 1, 2, 3, 4, 5];
  it('FIFO: 9 fault con 3 frame, 10 con 4', () => {
    expect(simulate(classic, 3, 'fifo').faults).toBe(9);
    expect(simulate(classic, 4, 'fifo').faults).toBe(10);
    expect(beladyAnomaly(classic)).toEqual({ k: 3, faultsK: 9, faultsK1: 10 });
  });
  it('LRU e OPT non mostrano l’anomalia sulla stessa stringa', () => {
    for (const p of ['lru', 'opt'] as const)
      for (let k = 1; k < 6; k++)
        expect(simulate(classic, k + 1, p).faults).toBeLessThanOrEqual(
          simulate(classic, k, p).faults,
        );
  });
  it('nessuna anomalia su una stringa banale', () => {
    expect(beladyAnomaly([1, 1, 1, 2, 2])).toBeNull();
  });
});

describe('proprietà (UAC-5)', () => {
  it('OPT ≤ LRU, OPT ≤ FIFO, OPT ≤ Clock; fault ≥ pagine distinte; hit + fault = n', () => {
    const r = rng(2027);
    for (let t = 0; t < 400; t++) {
      const n = r.int(1, 30);
      const alpha = r.int(1, 8);
      const refs = Array.from({ length: n }, () => r.int(0, alpha - 1));
      const k = r.int(1, 5);
      const res = Object.fromEntries(REPL_POLICIES.map((p) => [p, simulate(refs, k, p)]));
      const d = distinctPages(refs);
      for (const p of REPL_POLICIES) {
        expect(res[p]!.faults).toBeGreaterThanOrEqual(d);
        expect(res[p]!.faults + res[p]!.hits).toBe(n);
        expect(res[p]!.finalSet.length).toBe(Math.min(k, d));
      }
      expect(res.opt!.faults).toBeLessThanOrEqual(res.lru!.faults);
      expect(res.opt!.faults).toBeLessThanOrEqual(res.fifo!.faults);
      expect(res.opt!.faults).toBeLessThanOrEqual(res.clock!.faults);
    }
  });

  it('con k ≥ pagine distinte i fault sono esattamente le pagine distinte', () => {
    const r = rng(5);
    for (let t = 0; t < 100; t++) {
      const refs = Array.from({ length: 20 }, () => r.int(0, 5));
      for (const p of REPL_POLICIES) expect(simulate(refs, 6, p).faults).toBe(distinctPages(refs));
    }
  });

  it('LRU non ha mai l’anomalia (proprietà di stack)', () => {
    const r = rng(77);
    for (let t = 0; t < 200; t++) {
      const refs = Array.from({ length: 25 }, () => r.int(0, 6));
      for (let k = 1; k < 6; k++)
        expect(simulate(refs, k + 1, 'lru').faults).toBeLessThanOrEqual(
          simulate(refs, k, 'lru').faults,
        );
    }
  });

  it('esiste almeno una stringa casuale con anomalia FIFO', () => {
    const r = rng(9);
    let found = false;
    for (let t = 0; t < 2000 && !found; t++) {
      const refs = Array.from({ length: 40 }, () => r.int(1, 10));
      found = beladyAnomaly(refs, 8) !== null;
    }
    expect(found).toBe(true);
  });
});

describe('EAT', () => {
  it('p = 1/1000, tM = 100 ns, tFault = 8 ms', () => {
    const v = eat(pFromOneIn(1000), 100, toNs(8, 'ms'));
    expect(v).toBeCloseTo(8099.9, 6);
  });
  it('p in percentuale', () => {
    expect(pFromPercent(0.05)).toBeCloseTo(0.0005, 12);
    expect(eat(pFromPercent(50), 10, 30)).toBe(20);
  });
  it('conversioni e casi limite', () => {
    expect(toNs(2, 'us')).toBe(2000);
    expect(eat(0, 100, 5e6)).toBe(100);
    expect(eat(1, 100, 5e6)).toBe(5e6);
    expect(() => eat(1.2, 1, 2)).toThrow();
    expect(() => pFromOneIn(0)).toThrow();
  });
  it('maxFaultRate: EAT risultante = (1+x)·tM', () => {
    const tM = 200;
    const tF = toNs(10, 'ms');
    const p = maxFaultRate(tM, tF, 0.1);
    expect(eat(p, tM, tF)).toBeCloseTo(220, 6);
    expect(() => maxFaultRate(10, 5, 0.1)).toThrow();
  });
});
