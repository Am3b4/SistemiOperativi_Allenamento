import { describe, expect, it } from 'vitest';
import {
  KiB,
  MiB,
  allocate,
  allocateSequence,
  externalFragmentation,
  formatBytes,
  largestHole,
  linearTableBytes,
  log2Exact,
  numFrames,
  numPages,
  pageBits,
  translatePage,
  translateSegment,
  toLogical,
  toPhysical,
  totalFree,
  vpnOf,
  offsetOf,
  type Hole,
  type SegConfig,
} from './memory';

describe('unità', () => {
  it('formatBytes e log2Exact', () => {
    expect(formatBytes(4 * MiB)).toBe('4 MiB');
    expect(formatBytes(1536)).toBe('1536 B');
    expect(formatBytes(3 * KiB)).toBe('3 KiB');
    expect(formatBytes(2 ** 39)).toBe('512 GiB');
    expect(log2Exact(4096)).toBe(12);
    expect(log2Exact(1000)).toBeNull();
  });
});

describe('base/bounds', () => {
  it('logico → fisico e limiti', () => {
    expect(toPhysical(5000, 1200, 300)).toEqual({ ok: true, value: 5300 });
    expect(toPhysical(5000, 1200, 1199)).toEqual({ ok: true, value: 6199 });
    expect(toPhysical(5000, 1200, 1200)).toEqual({ ok: false });
    expect(toPhysical(5000, 1200, -1)).toEqual({ ok: false });
  });
  it('fisico → logico', () => {
    expect(toLogical(5000, 1200, 5300)).toEqual({ ok: true, value: 300 });
    expect(toLogical(5000, 1200, 4999)).toEqual({ ok: false });
    expect(toLogical(5000, 1200, 6200)).toEqual({ ok: false });
  });
  it('proprietà: round trip', () => {
    for (let l = 0; l < 100; l++) {
      const p = toPhysical(777, 100, l);
      expect(p.ok && toLogical(777, 100, p.value)).toEqual({ ok: true, value: l });
    }
  });
});

const H: Hole[] = [
  { start: 0, size: 10 },
  { start: 20, size: 4 },
  { start: 30, size: 7 },
  { start: 50, size: 15 },
  { start: 80, size: 6 },
];

describe('allocazione contigua', () => {
  it('first/best/worst su richiesta 5', () => {
    expect(allocate(H, 5, 'first').index).toBe(0);
    expect(allocate(H, 5, 'best').index).toBe(4);
    expect(allocate(H, 5, 'worst').index).toBe(3);
    expect(allocate(H, 5, 'worst').holes[3]).toEqual({ start: 55, size: 10 });
  });
  it('buco esaurito sparisce; richiesta troppo grande fallisce', () => {
    const r = allocate(H, 4, 'best');
    expect(r.index).toBe(1);
    expect(r.holes).toHaveLength(4);
    const f = allocate(H, 16, 'first');
    expect(f.index).toBe(-1);
    expect(f.address).toBeNull();
    expect(f.holes).toEqual(H);
  });
  it('best fit: parità → primo buco', () => {
    const hs: Hole[] = [
      { start: 0, size: 6 },
      { start: 10, size: 6 },
    ];
    expect(allocate(hs, 5, 'best').index).toBe(0);
    expect(allocate(hs, 5, 'worst').index).toBe(0);
  });
  it('sequenza first-fit vs next-fit', () => {
    expect(allocateSequence(H, [5, 5, 5], 'first').addresses).toEqual([0, 5, 30]);
    expect(allocateSequence(H, [5, 5, 5], 'next').addresses).toEqual([0, 30, 50]);
  });
  it('next-fit: giro circolare', () => {
    const hs: Hole[] = [
      { start: 0, size: 8 },
      { start: 10, size: 2 },
    ];
    expect(allocate(hs, 3, 'next', 0).index).toBe(0);
    expect(allocate(hs, 3, 'next', 1).index).toBe(0);
  });
  it('libero totale, buco massimo, frammentazione esterna', () => {
    expect(totalFree(H)).toBe(42);
    expect(largestHole(H)).toBe(15);
    expect(externalFragmentation(H, 20)).toBe(true);
    expect(externalFragmentation(H, 15)).toBe(false);
    expect(externalFragmentation(H, 50)).toBe(false);
  });
  it('proprietà: la memoria libera cala della richiesta', () => {
    for (const p of ['first', 'best', 'worst', 'next'] as const) {
      for (let q = 1; q <= 15; q++) {
        const r = allocate(H, q, p);
        expect(totalFree(r.holes)).toBe(42 - q);
      }
    }
  });
});

const SEG: SegConfig = {
  addrBits: 14,
  segBits: 2,
  segments: {
    0: { base: 32768, size: 2048, growsDown: false },
    1: { base: 34816, size: 3000, growsDown: false },
    2: { base: 28672, size: 2048, growsDown: true },
  },
};

describe('segmentazione', () => {
  it('code e heap', () => {
    expect(translateSegment(SEG, 100)).toMatchObject({ ok: true, physical: 32868 });
    expect(translateSegment(SEG, 4096 + 300)).toMatchObject({
      ok: true,
      physical: 35116,
      segment: 1,
    });
    expect(translateSegment(SEG, 2048).ok).toBe(false);
    expect(translateSegment(SEG, 4096 + 2999).ok).toBe(true);
    expect(translateSegment(SEG, 4096 + 3000).ok).toBe(false);
  });
  it('stack cresce verso il basso', () => {
    expect(translateSegment(SEG, 8192 + 3700)).toMatchObject({ ok: true, physical: 28276 });
    expect(translateSegment(SEG, 8192 + 4095)).toMatchObject({ ok: true, physical: 28671 });
    expect(translateSegment(SEG, 8192 + 2048)).toMatchObject({ ok: true, physical: 26624 });
    expect(translateSegment(SEG, 8192 + 2047).ok).toBe(false);
    expect(translateSegment(SEG, 8192 + 1000).ok).toBe(false);
  });
  it('segmento non definito → fault', () => {
    expect(translateSegment(SEG, 3 * 4096 + 1)).toMatchObject({ ok: false, segment: 3 });
  });
});

describe('paginazione', () => {
  it('VPN e offset con pagina non potenza di 2', () => {
    expect(vpnOf(4321, 1000)).toBe(4);
    expect(offsetOf(4321, 1000)).toBe(321);
    expect(translatePage(4321, 1000, { 4: 9 })).toEqual({
      vpn: 4,
      offset: 321,
      frame: 9,
      physical: 9321,
    });
    expect(translatePage(4321, 1000, {}).physical).toBeNull();
  });
  it('pagina 4 KiB', () => {
    expect(vpnOf(0x3a7c, 4096)).toBe(3);
    expect(offsetOf(0x3a7c, 4096)).toBe(0xa7c);
    expect(translatePage(0x3a7c, 4096, { 3: 0x15 }).physical).toBe(0x15a7c);
  });
  it('bit e dimensioni', () => {
    expect(pageBits(32, 4096)).toEqual({ offsetBits: 12, vpnBits: 20 });
    expect(() => pageBits(32, 1000)).toThrow();
    expect(numPages(2 ** 32, 4096)).toBe(2 ** 20);
    expect(linearTableBytes(32, 4096, 4)).toBe(4 * MiB);
    expect(linearTableBytes(48, 4096, 8)).toBe(2 ** 39);
    expect(numFrames(64 * MiB, 4096)).toBe(16384);
  });
  it('proprietà: vpn·page + offset = indirizzo', () => {
    for (const ps of [1000, 600, 4096, 512]) {
      for (let a = 0; a < 20000; a += 137) {
        expect(vpnOf(a, ps) * ps + offsetOf(a, ps)).toBe(a);
        expect(offsetOf(a, ps)).toBeLessThan(ps);
      }
    }
  });
});
