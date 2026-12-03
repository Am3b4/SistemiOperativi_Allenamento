import { describe, expect, it } from 'vitest';
import { rng } from './rng';
import {
  emat,
  ematHit,
  ematMiss,
  hitRateFor,
  linearTableBytes,
  multiLevelUsage,
  ptGeometry,
  simulateArray,
} from './tlb';

describe('emat', () => {
  it('caso di riferimento a 1 livello', () => {
    // 0.9·(10+100) + 0.1·(10+200) = 99 + 21 = 120
    expect(emat(0.9, 10, 100)).toBeCloseTo(120, 9);
  });
  it('caso a 3 livelli', () => {
    // hit 70, miss 5 + 4·50 = 205; 0.8·70 + 0.2·205 = 56 + 41 = 97
    expect(ematMiss(5, 50, 3)).toBe(205);
    expect(ematHit(5, 50)).toBe(55);
    expect(emat(0.8, 5, 50, 3)).toBeCloseTo(0.8 * 55 + 0.2 * 205, 9);
  });
  it('estremi: h=1 e h=0', () => {
    expect(emat(1, 7, 90, 4)).toBe(97);
    expect(emat(0, 7, 90, 4)).toBe(7 + 5 * 90);
  });
  it('monotona decrescente in h', () => {
    const r = rng(5);
    for (let i = 0; i < 100; i++) {
      const t = r.int(1, 20);
      const m = r.int(30, 200);
      const l = r.int(1, 4);
      const h1 = r.next();
      const h2 = Math.min(1, h1 + r.next() * (1 - h1));
      expect(emat(h2, t, m, l)).toBeLessThanOrEqual(emat(h1, t, m, l) + 1e-9);
    }
  });
  it('hitRateFor inverte emat', () => {
    const r = rng(9);
    for (let i = 0; i < 100; i++) {
      const t = r.int(1, 20);
      const m = r.int(30, 200);
      const l = r.int(1, 4);
      const h = r.int(50, 99) / 100;
      expect(hitRateFor(emat(h, t, m, l), t, m, l)).toBeCloseTo(h, 9);
    }
  });
  it('errori su parametri non validi', () => {
    expect(() => emat(1.2, 1, 1)).toThrow();
    expect(() => emat(0.5, 1, 1, 0)).toThrow();
  });
});

describe('ptGeometry', () => {
  it('x86-64 like: 48 bit, 4 KiB, 8 B → 4 livelli da 9 bit', () => {
    const g = ptGeometry({ vaBits: 48, pageBytes: 4096, pteBytes: 8 });
    expect(g.offsetBits).toBe(12);
    expect(g.vpnBits).toBe(36);
    expect(g.entriesPerPage).toBe(512);
    expect(g.levels).toBe(4);
    expect(g.bitsPerLevel).toEqual([9, 9, 9, 9]);
  });
  it('resto sul livello esterno: 32 bit, 4 KiB, 8 B → 3 livelli (2+9+9)', () => {
    const g = ptGeometry({ vaBits: 32, pageBytes: 4096, pteBytes: 8 });
    expect(g.vpnBits).toBe(20);
    expect(g.levels).toBe(3);
    expect(g.bitsPerLevel).toEqual([2, 9, 9]);
  });
  it('proprietà: i bit per livello sommano al VPN e livelli = ceil', () => {
    for (const va of [30, 32, 36, 40, 44, 48])
      for (const page of [1024, 2048, 4096, 16384])
        for (const pte of [4, 8]) {
          const g = ptGeometry({ vaBits: va, pageBytes: page, pteBytes: pte });
          expect(g.bitsPerLevel.reduce((a, b) => a + b, 0)).toBe(g.vpnBits);
          expect(g.bitsPerLevel.length).toBe(Math.ceil(g.vpnBits / g.fullIndexBits));
          expect(g.bitsPerLevel.every((b) => b >= 1 && b <= g.fullIndexBits)).toBe(true);
        }
  });
  it('rifiuta valori non validi', () => {
    expect(() => ptGeometry({ vaBits: 32, pageBytes: 3000, pteBytes: 4 })).toThrow();
    expect(() => ptGeometry({ vaBits: 10, pageBytes: 4096, pteBytes: 4 })).toThrow();
  });
});

describe('memoria tabelle', () => {
  const g = ptGeometry({ vaBits: 32, pageBytes: 4096, pteBytes: 4 }); // 2 livelli da 10 bit
  it('lineare: 2^20 · 4 B = 4 MiB', () => {
    expect(linearTableBytes(g)).toBe(4 * 1024 * 1024);
  });
  it('multilivello: 1500 pagine → 2 tabelle foglia + 1 radice = 12 KiB', () => {
    const u = multiLevelUsage(g, 1500);
    expect(u.tablesPerLevel).toEqual([1, 2]);
    expect(u.totalBytes).toBe(3 * 4096);
  });
  it('una sola pagina usata: una tabella per livello', () => {
    const u = multiLevelUsage(g, 1);
    expect(u.totalTables).toBe(g.levels);
  });
  it('tutto lo spazio usato: il multilivello supera la lineare', () => {
    const u = multiLevelUsage(g, 2 ** 20);
    expect(u.totalBytes).toBe((1024 + 1) * 4096);
    expect(u.totalBytes).toBeGreaterThan(linearTableBytes(g));
  });
  it('crescente nelle pagine usate', () => {
    let prev = 0;
    for (let n = 1; n < 5000; n += 137) {
      const t = multiLevelUsage(g, n).totalBytes;
      expect(t).toBeGreaterThanOrEqual(prev);
      prev = t;
    }
  });
  it('un livello: coincide con la lineare', () => {
    const g1 = ptGeometry({ vaBits: 20, pageBytes: 4096, pteBytes: 4 });
    expect(g1.levels).toBe(1);
    expect(multiLevelUsage(g1, 3).totalBytes).toBe(linearTableBytes(g1));
  });
  it('errori', () => {
    expect(() => multiLevelUsage(g, 0)).toThrow();
    expect(() => multiLevelUsage(g, 2 ** 20 + 1)).toThrow();
  });
});

describe('simulateArray', () => {
  it('array allineato: 1 miss per pagina', () => {
    // 1024 elementi da 4 B = 4096 B = 4 pagine da 1 KiB
    const r = simulateArray({ base: 0x4000, elemBytes: 4, count: 1024, pageBytes: 1024 });
    expect(r.misses).toBe(4);
    expect(r.hits).toBe(1020);
    expect(r.hitRate).toBeCloseTo(1020 / 1024, 12);
    expect(r.distinctPages).toBe(4);
  });
  it('array non allineato: una pagina in più', () => {
    const r = simulateArray({ base: 0x4000 + 512, elemBytes: 4, count: 1024, pageBytes: 1024 });
    expect(r.misses).toBe(5);
  });
  it('passo grande: ogni accesso in una pagina diversa', () => {
    const r = simulateArray({ base: 0, elemBytes: 8, count: 10, stride: 128, pageBytes: 1024 });
    expect(r.misses).toBe(10);
    expect(r.hits).toBe(0);
  });
  it('seconda scansione: TLB capiente → nessun miss', () => {
    const r = simulateArray({ base: 0, elemBytes: 4, count: 512, pageBytes: 256, passes: 2 });
    expect(r.missesPerPass).toEqual([8, 0]);
  });
  it('seconda scansione con LRU troppo piccola: miss su ogni pagina', () => {
    const r = simulateArray({
      base: 0,
      elemBytes: 4,
      count: 512,
      pageBytes: 256,
      tlbEntries: 4,
      passes: 2,
    });
    expect(r.missesPerPass).toEqual([8, 8]);
  });
  it('LRU con una sola entry e pagina ripetuta', () => {
    const r = simulateArray({ base: 0, elemBytes: 4, count: 100, pageBytes: 4096, tlbEntries: 1 });
    expect(r.misses).toBe(1);
  });
  it('proprietà: con TLB capiente, misses = pagine distinte (prima scansione)', () => {
    const r = rng(77);
    for (let i = 0; i < 200; i++) {
      const elem = r.pick([2, 4, 8, 16]);
      const page = r.pick([256, 512, 1024, 4096]);
      const base = r.int(0, 50) * page + r.int(0, page / elem - 1) * elem;
      const count = r.int(1, 400);
      const stride = r.int(1, 40);
      const s = simulateArray({ base, elemBytes: elem, count, stride, pageBytes: page });
      const set = new Set<number>();
      for (let k = 0; k < count; k++) set.add(Math.floor((base + k * stride * elem) / page));
      expect(s.misses).toBe(set.size);
      expect(s.hits + s.misses).toBe(count);
    }
  });
  it('proprietà: più entry LRU non aumentano i miss (scansione sequenziale)', () => {
    const r = rng(3);
    for (let i = 0; i < 100; i++) {
      const a = {
        base: r.int(0, 20) * 1024,
        elemBytes: 4,
        count: r.int(10, 600),
        stride: r.int(1, 3),
        pageBytes: 256,
        passes: 2,
      };
      const small = simulateArray({ ...a, tlbEntries: r.int(1, 3) });
      const big = simulateArray({ ...a, tlbEntries: 64 });
      expect(big.misses).toBeLessThanOrEqual(small.misses);
    }
  });
  it('errori', () => {
    expect(() => simulateArray({ base: 0, elemBytes: 4, count: 0, pageBytes: 64 })).toThrow();
    expect(() =>
      simulateArray({ base: 0, elemBytes: 4, count: 1, pageBytes: 64, tlbEntries: 0 }),
    ).toThrow();
  });
});
