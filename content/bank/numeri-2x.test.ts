// Verifica dei (pochi) valori numerici banali presenti nella banca di teoria 2.x.
import { describe, expect, it } from 'vitest';
import { fmt } from '../../src/generators/util';
import { BANK } from './2-3';

describe('numeri banca 2.3', () => {
  it('lottery: P = ticket / totale', () => {
    const item = BANK.find((x) => x.id === 'b:2.3:014')!;
    expect(item.stem).toContain('A con 30 ticket e B con 90 ticket');
    const pct = (t: number) => `${fmt(t * 100, 1)}%`;
    expect(item.answer).toBe(pct(30 / (30 + 90)));
    expect(item.distractors).toEqual([pct(30 / 100), pct(30 / 90), pct(90 / (30 + 90))]);
  });
});
