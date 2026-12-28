// I numeri degli esempi nelle schede riscritte devono coincidere con quelli dei motori.
import { describe, expect, it } from 'vitest';
import lez26 from './2-6.md?raw';
import { formatBytes, offsetOf, pagePhysical, vpnOf } from '../../src/engine/memory';
import { simulate } from '../../src/engine/replacement';
import {
  emat,
  ematHit,
  ematMiss,
  linearTableBytes,
  ptGeometry,
  simulateArray,
} from '../../src/engine/tlb';

const DOCS = import.meta.glob<string>('./*.md', { query: '?raw', import: 'default', eager: true });
const KiB = 1024;
const MiB = 1024 * KiB;
const n2 = (x: number) => Number(x.toFixed(2));

describe('risposte nascoste', () => {
  it.each(Object.entries(DOCS))('%s: ogni <details> ha un summary ed è chiuso', (_, md) => {
    const count = (re: RegExp) => md.match(re)?.length ?? 0;
    const blocks = count(
      /^<details>\n<summary>Mostra risposta<\/summary>\n\n\S[^<]*?\n\n<\/details>$/gm,
    );
    expect(count(/<details/g)).toBe(blocks);
    expect(count(/<\/details>/g)).toBe(blocks);
  });
});

describe('scheda 2.6', () => {
  const md = lez26;
  const pt32 = ptGeometry({ vaBits: 32, pageBytes: 4 * KiB, pteBytes: 4 });
  const pt48 = ptGeometry({ vaBits: 48, pageBytes: 4 * KiB, pteBytes: 8 });

  it('EMAT', () => {
    expect([ematHit(1, 100), ematMiss(1, 100), n2(emat(0.98, 1, 100))]).toEqual([101, 201, 103]);
    expect(md).toContain('hit 101 ns, miss 201 ns, **EMAT = 103 ns**');
    expect([ematMiss(1, 100, 4), n2(emat(0.99, 1, 100, 4))]).toEqual([501, 105]);
    expect(md).toContain("una miss costa 501 ns, ma l'**EMAT è 105 ns**");
  });

  it('miss su un array', () => {
    const r = simulateArray({ base: 0, elemBytes: 4, count: 2048, pageBytes: 4 * KiB });
    expect([r.misses, n2(r.hitRate * 100)]).toEqual([2, 99.9]);
    expect(md).toContain("**2 miss** su 2048 accessi all'array: il 99.9% di hit");
  });

  it('LRU su un ciclo e su due letture', () => {
    const run = simulate([0, 1, 2, 3, 0, 1, 2, 3], 3, 'lru');
    expect(run.faults).toBe(8);
    const evicted = run.steps.map((s) => s.victim ?? '–').join(' | ');
    expect(md).toContain(`| Voce che esce | ${evicted} |`);
    const twice = (tlbEntries: number) =>
      simulateArray({
        base: 0,
        elemBytes: 4 * KiB,
        count: 12,
        pageBytes: 4 * KiB,
        tlbEntries,
        passes: 2,
      });
    expect(twice(8).missesPerPass).toEqual([12, 12]);
    expect(twice(12).missesPerPass).toEqual([12, 0]);
    expect(md).toContain('12, come la prima.');
  });

  it('copertura e huge pages', () => {
    expect(formatBytes(64 * 4 * KiB)).toBe('256 KiB');
    expect(formatBytes(64 * 2 * MiB)).toBe('128 MiB');
    expect(md).toContain('sono 256 KiB');
    expect(md).toContain('coprono 128 MiB, cioè 512 volte tanto');
    expect(md).toContain(`100 · 3 · 2 MiB = ${100 * 3 * 2} MiB`);
  });

  it('dimensioni delle page table', () => {
    expect(linearTableBytes(pt32)).toBe(4 * MiB);
    expect(linearTableBytes(pt48)).toBe(512 * 1024 * MiB);
    expect(pt32.bitsPerLevel).toEqual([10, 10]);
    expect(pt48.bitsPerLevel).toEqual([9, 9, 9, 9]);
    expect(2 ** (pt48.vpnBits - pt48.fullIndexBits) * 8).toBe(1024 * MiB);
    expect(ptGeometry({ vaBits: 32, pageBytes: 4 * KiB, pteBytes: 8 }).bitsPerLevel).toEqual([
      2, 9, 9,
    ]);
    expect((1 + 4) * 4).toBe(20);
    for (const t of [
      '512 GiB',
      '**20 KiB invece di 4 MiB**',
      '1 GiB per processo',
      'il più esterno ha solo 2 bit',
    ])
      expect(md).toContain(t);
  });

  it('lettura completa', () => {
    const va = 0x00803a10;
    const vpn = vpnOf(va, 4 * KiB);
    expect([vpn, vpn >> 10, vpn & 0x3ff, offsetOf(va, 4 * KiB)]).toEqual([2051, 2, 3, 2576]);
    const pa = pagePhysical(90, 4 * KiB, 2576);
    expect(md).toContain(`90 · 4096 + 2576 = ${pa}, cioè \`0x${pa.toString(16).toUpperCase()}\``);
    expect(md).toContain(`1 + 3 · 100 = **${ematMiss(1, 100, 2)} ns**`);
  });
});
