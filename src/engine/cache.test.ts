import { describe, expect, it } from 'vitest';
import { addressBits, amat, amat2, cacheLines, requiredHitRate, toBytes, toNs } from './cache';

describe('amat', () => {
  it('sequenziale: 2 + 0.1·60 = 8', () => {
    expect(amat(0.9, 2, 60)).toBeCloseTo(8, 9);
  });
  it('parallelo: 0.9·2 + 0.1·60 = 7.8', () => {
    expect(amat(0.9, 2, 60, 'parallelo')).toBeCloseTo(7.8, 9);
  });
  it('estremi', () => {
    expect(amat(1, 3, 100)).toBe(3);
    expect(amat(0, 3, 100)).toBe(103);
    expect(amat(0, 3, 100, 'parallelo')).toBe(100);
  });
  it('hit rate non valido', () => {
    expect(() => amat(1.2, 1, 1)).toThrow();
  });
  it('due livelli: 1 + 0.1·(10 + 0.5·100) = 7', () => {
    expect(amat2(0.9, 1, 0.5, 10, 100)).toBeCloseTo(7, 9);
  });
});

describe('requiredHitRate', () => {
  it('inversa di amat', () => {
    for (const model of ['sequenziale', 'parallelo'] as const) {
      const h = requiredHitRate(amat(0.95, 2, 80, model), 2, 80, model);
      expect(h).toBeCloseTo(0.95, 9);
    }
  });
  it('esempio: target 5 con tc=2, tm=60 → h=0.95', () => {
    expect(requiredHitRate(5, 2, 60)).toBeCloseTo(0.95, 9);
  });
  it('irraggiungibile', () => {
    expect(() => requiredHitRate(1, 2, 60)).toThrow();
  });
});

describe('unità', () => {
  it('binarie vs decimali', () => {
    expect(toBytes(4, 'KiB')).toBe(4096);
    expect(toBytes(4, 'KB')).toBe(4000);
    expect(toBytes(2, 'MiB')).toBe(2097152);
    expect(toBytes(1, 'GiB')).toBe(1073741824);
  });
  it('tempi', () => {
    expect(toNs(0.12, 'µs')).toBe(120);
    expect(toNs(2, 'ms')).toBe(2_000_000);
  });
  it('linee e bit di indirizzo', () => {
    expect(cacheLines(toBytes(32, 'KiB'), 64)).toBe(512);
    expect(() => cacheLines(100, 64)).toThrow();
    expect(addressBits(toBytes(4, 'GiB'))).toBe(32);
    expect(() => addressBits(1000)).toThrow();
  });
});
