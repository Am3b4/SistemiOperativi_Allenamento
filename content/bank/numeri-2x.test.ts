// Verifica dei (pochi) valori numerici banali presenti nelle banche di teoria 2.x.
import { describe, expect, it } from 'vitest';
import { fmt } from '../../src/generators/util';
import { allocate, numPages, toPhysical, vpnOf } from '../../src/engine/memory';
import { ptGeometry } from '../../src/engine/tlb';
import { BANK } from './2-3';
import { BANK as B24 } from './2-4';
import { BANK as B25 } from './2-5';
import { BANK as B26 } from './2-6';

describe('numeri banca 2.3', () => {
  it('lottery: P = ticket / totale', () => {
    const item = BANK.find((x) => x.id === 'b:2.3:014')!;
    expect(item.stem).toContain('A con 30 ticket e B con 90 ticket');
    const pct = (t: number) => `${fmt(t * 100, 1)}%`;
    expect(item.answer).toBe(pct(30 / (30 + 90)));
    expect(item.distractors).toEqual([
      pct(30 / 100),
      pct(30 / 90),
      pct(90 / (30 + 90)),
      pct(1 / 2),
    ]);
  });
});

describe('numeri banche 2.4–2.6 (calcolati dai motori)', () => {
  const byId = (id: string) => [...B24, ...B25, ...B26].find((x) => x.id === id)!;

  it('2.4: base/bounds', () => {
    const q18 = byId('b:2.4:018');
    expect(q18.stem).toContain('bounds = 1600 e base = 7000');
    expect(q18.answer).toContain('1750');
    expect(toPhysical(7000, 1600, 1750).ok).toBe(false);
    for (const v of [0, 1599, 900]) expect(toPhysical(7000, 1600, v).ok).toBe(true);

    const q19 = byId('b:2.4:019');
    expect(q19.stem).toContain('base = 4000 e bounds = 800');
    expect(q19.stem).toContain('virtuale 300');
    const r = toPhysical(4000, 800, 300);
    expect(r.ok && String(r.value)).toBe(q19.answer);
  });

  it('2.4: best fit', () => {
    const q = byId('b:2.4:028');
    const sizes = [300, 120, 500, 110];
    expect(q.stem).toContain(sizes.join(', '));
    let start = 0;
    const holes = sizes.map((size) => {
      const h = { start, size };
      start += size + 10;
      return h;
    });
    const res = allocate(holes, 100, 'best');
    expect(q.answer).toBe(`Il buco da ${sizes[res.index]}`);
  });

  it('2.5: pagine, frammentazione interna e VPN', () => {
    const q16 = byId('b:2.5:016');
    expect(q16.stem).toContain('10 000 byte');
    const pages = numPages(10_000, 4096);
    const waste = pages * 4096 - 10_000;
    expect(q16.answer).toBe(
      `${pages} pagine, circa ${String(waste).replace(/\B(?=(\d{3})+$)/g, ' ')} byte sprecati`,
    );

    const q27 = byId('b:2.5:027');
    expect(q27.stem).toContain('indirizzo 3000');
    expect(q27.answer).toBe(String(vpnOf(3000, 1024)));
  });

  it('2.6: copertura della TLB', () => {
    expect(byId('b:2.6:017').explanation).toContain('32 voci con pagine da 16 KiB coprono 512 KiB');
    expect((32 * 16 * 1024) / 1024).toBe(512);
  });

  it('2.6: bit del primo livello', () => {
    const q = byId('b:2.6:024');
    expect(q.stem).toContain('32 bit');
    const g = ptGeometry({ vaBits: 32, pageBytes: 4096, pteBytes: 4 });
    expect(g.levels).toBe(2);
    expect(q.answer).toBe(String(g.bitsPerLevel[0]));
  });
});
