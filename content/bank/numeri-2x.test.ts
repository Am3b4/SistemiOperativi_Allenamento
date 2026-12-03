// Verifica dei (pochi) valori numerici banali presenti nella banca di teoria 2.x.
import { describe, expect, it } from 'vitest';
import { BANK } from './2-3';

describe('numeri banca 2.3', () => {
  it('lottery: P = ticket / totale', () => {
    const item = BANK.find((x) => x.id === 'b:2.3:014')!;
    expect(item.stem).toContain('25 ticket su 100');
    const p = (25 / 100) * 100;
    expect(item.answer).toBe(`${p}%`);
    for (const d of item.distractors) expect(d).not.toBe(`${p}%`);
  });
});
