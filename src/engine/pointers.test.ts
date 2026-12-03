import { describe, expect, it } from 'vitest';
import { arraySize, elemAddr2D, hex, parseHex, ptrAdd, ptrDiff, sizeOf, valueAt } from './pointers';

describe('puntatori', () => {
  it('ptrAdd scala per la dimensione', () => {
    expect(hex(ptrAdd(0x1000, 3, 'int'))).toBe('0x0000100c');
    expect(hex(ptrAdd(0x1000, 3, 'double'), true)).toBe('0x00001018');
    expect(hex(ptrAdd(0x1000, -2, 'short'))).toBe('0x00000ffc');
    expect(ptrAdd(0x1000, 5, 'char')).toBe(0x1005);
  });
  it('&a[i][j]: int a[3][5], &a[2][1] = base + 11·4', () => {
    expect(elemAddr2D(0x2000, 2, 1, 5, 'int')).toBe(0x2000 + 44);
    expect(elemAddr2D(0x2000, 0, 0, 5, 'int')).toBe(0x2000);
  });
  it('ptrDiff in elementi, anche negativa', () => {
    expect(ptrDiff(0x1018, 0x1000, 'int')).toBe(6);
    expect(ptrDiff(0x1000, 0x1018, 'double')).toBe(-3);
    expect(() => ptrDiff(0x1003, 0x1000, 'int')).toThrow();
  });
  it('arraySize', () => {
    expect(arraySize('short', [7])).toBe(14);
    expect(arraySize('double', [3, 4])).toBe(96);
    expect(sizeOf('char')).toBe(1);
  });
  it('hex / parseHex', () => {
    expect(parseHex(hex(0xdeadbeef))).toBe(0xdeadbeef);
    expect(hex(255, true, 4)).toBe('0x00FF');
    expect(() => hex(-1)).toThrow();
    expect(() => parseHex('12')).toThrow();
  });
  it('valueAt', () => {
    expect(valueAt([5, 6, 7, 8], 1, 2)).toBe(8);
    expect(valueAt([5, 6, 7, 8], 3, -3)).toBe(5);
    expect(() => valueAt([5, 6], 1, 1)).toThrow();
  });
});
