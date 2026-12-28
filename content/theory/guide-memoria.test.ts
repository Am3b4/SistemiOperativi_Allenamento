// Le guide dell'area Memoria devono contenere i numeri calcolati dai motori (CONTENUTI.md §5).
import { describe, expect, it } from 'vitest';
import allocazione from './guida.allocazione.md?raw';
import paging from './guida.paging.md?raw';
import tlb from './guida.tlb.md?raw';
import rimpiazzo from './guida.rimpiazzo.md?raw';
import {
  allocateAt,
  allocateSequence,
  externalFragmentation,
  formatBytes,
  largestHole,
  linearTableBytes,
  numFrames,
  numPages,
  pageBits,
  pagePhysical,
  toLogical,
  toPhysical,
  totalFree,
  translatePage,
  translateSegment,
  vpnOf,
  offsetOf,
  type FitPolicy,
  type Hole,
  type SegConfig,
} from '../../src/engine/memory';
import {
  ematHit,
  ematMiss,
  emat,
  hitRateFor,
  linearTableBytes as linearPt,
  multiLevelUsage,
  ptGeometry,
  simulateArray,
} from '../../src/engine/tlb';
import { pow2Bytes } from '../../src/generators/brevi';
import {
  REPL_POLICIES,
  eat,
  maxFaultRate,
  simulate,
  toNs,
  type ReplStep,
} from '../../src/engine/replacement';

const hex = (n: number) => `0x${n.toString(16).toUpperCase()}`;
const n2 = (x: number) => Number(x.toFixed(2));

describe('guida allocazione', () => {
  const md = allocazione;

  it('mem-rilocazione', () => {
    const ok = (r: ReturnType<typeof toPhysical>) => (r.ok ? r.value : null);
    expect(ok(toPhysical(14000, 2500, 1830))).toBe(15830);
    expect(md).toContain('**15830**');
    expect(toPhysical(14000, 2500, 2500).ok).toBe(false);
    expect(ok(toPhysical(14000, 2500, 2499))).toBe(16499);
    expect(md).toContain('fisico 16499');
    expect(ok(toLogical(14000, 2500, 16100))).toBe(2100);
    expect(md).toContain('**2100**');
    expect(toLogical(14000, 2500, 13950).ok).toBe(false);
    expect(13950 - 14000).toBe(-50);
    expect(md).toContain('−50');
    const h = toPhysical(0x4000, 0x800, 0x7f0);
    expect(h.ok && hex(h.value)).toBe('0x47F0');
    expect(md).toContain('**0x47F0**');
    expect(0x800).toBe(2048);
    expect(md).toContain('vale 2048');
  });

  it('mem-alloc', () => {
    const holes: Hole[] = [
      { start: 8, size: 12 },
      { start: 30, size: 6 },
      { start: 44, size: 20 },
      { start: 70, size: 9 },
      { start: 90, size: 15 },
    ];
    const reqs = [7, 14, 5, 10];
    for (const [pol, name] of [
      ['first', 'first-fit'],
      ['best', 'best-fit'],
      ['worst', 'worst-fit'],
      ['next', 'next-fit'],
    ] as [FitPolicy, string][]) {
      const s = allocateSequence(holes, reqs, pol);
      const row = `| ${name} | ${s.addresses.join(', ')} | ${largestHole(s.holes)} KiB |`;
      expect(md, row).toContain(row);
    }
    // best-fit passo per passo
    let cur = holes;
    const expected = [
      { addr: 70, rest: '(inizio 77, 2 KiB)' },
      { addr: 90, rest: '(inizio 104, 1 KiB)' },
      { addr: 30, rest: '(inizio 35, 1 KiB)' },
      { addr: 8, rest: '(inizio 18, 2 KiB)' },
    ];
    reqs.forEach((q, i) => {
      const bestIdx = cur.reduce(
        (b, h, j) => (h.size >= q && (b < 0 || h.size < cur[b]!.size) ? j : b),
        -1,
      );
      const res = allocateAt(cur, q, bestIdx);
      expect(res.address).toBe(expected[i]!.addr);
      expect(md).toContain(`indirizzo **${expected[i]!.addr}**`);
      const r = cur[bestIdx]!;
      const left = { start: r.start + q, size: r.size - q };
      expect(md).toContain(`(inizio ${left.start}, ${left.size} KiB)`);
      cur = res.holes;
    });
    expect(expected.map((e) => e.rest).length).toBe(4);
    // frammentazione esterna dopo first-fit
    const first = allocateSequence(holes, reqs, 'first');
    expect(totalFree(first.holes)).toBe(26);
    expect(largestHole(first.holes)).toBe(9);
    expect(externalFragmentation(first.holes, 12)).toBe(true);
    expect(md).toContain('restano liberi 26 KiB in totale');
    expect(md).toContain('è di 9 KiB');
    expect(md).toContain('una richiesta da 12 KiB fallisce');
  });

  it('seg-traduzione', () => {
    const cfg: SegConfig = {
      addrBits: 14,
      segBits: 2,
      segments: {
        0: { base: 0x4000, size: 2304, growsDown: false },
        1: { base: 0x6000, size: 1536, growsDown: false },
        2: { base: 0x9000, size: 1280, growsDown: true },
      },
    };
    const grouped = (v: number) => {
      const b = v.toString(2).padStart(14, '0');
      const rest = b.slice(2).match(/.{4}/g)!.join(' ');
      return `${b.slice(0, 2)} \\| ${rest}`;
    };
    const cases = [0x07c0, 0x1700, 0x2f40, 0x2100, 0x3000];
    const res = cases.map((v) => translateSegment(cfg, v));
    // riga della tabella: indirizzo, binario
    const hex4 = (v: number) => `0x${v.toString(16).toUpperCase().padStart(4, '0')}`;
    cases.forEach((v) => expect(md).toContain(`| ${hex4(v)} | ${grouped(v)} |`));
    const r0 = res[0]!;
    expect(r0.ok && r0.offset).toBe(1984);
    expect(r0.ok && hex(r0.physical)).toBe('0x47C0');
    expect(md).toContain('code, 1984');
    expect(md).toContain('**0x47C0**');
    expect(res[1]).toMatchObject({ ok: false, segment: 1, offset: 1792 });
    expect(md).toContain('heap, 1792');
    const r2 = res[2]!;
    expect(r2.ok && r2.offset - 4096).toBe(-192);
    expect(r2.ok && hex(r2.physical)).toBe('0x8F40');
    expect(md).toContain('3904 − 4096 = −192');
    expect(md).toContain('**0x8F40**');
    expect(res[3]).toMatchObject({ ok: false, segment: 2, offset: 256 });
    expect(256 - 4096).toBe(-3840);
    expect(md).toContain('256 − 4096 = −3840');
    expect(res[4]).toMatchObject({ ok: false, segment: 3 });
    expect(md.match(/\*\*segmentation fault\*\*/g)?.length).toBe(3);
    // distrattori dello stack
    expect(hex(0x9000 + 3904)).toBe('0x9F40');
    expect(hex(0x9000 - 3904)).toBe('0x80C0');
    expect(md).toContain('0x9F40');
    expect(md).toContain('0x80C0');
  });
});

describe('guida paging', () => {
  const md = paging;

  it('pag-indirizzo', () => {
    const table = { 0: 7, 1: 3, 2: 12, 3: 5, 4: 9, 5: 1 };
    Object.entries(table).forEach(([v, f]) => expect(md).toContain(`| ${v} | ${f} |`));
    const t = translatePage(9500, 2048, table);
    expect(t).toMatchObject({ vpn: 4, offset: 1308, frame: 9, physical: 19740 });
    expect(md).toContain('9500 div 2048 = **4**');
    expect(md).toContain('9500 mod 2048 = **1308**');
    expect(4 * 2048 + 1308).toBe(9500);
    const bin = (9500).toString(2).padStart(16, '0');
    expect(md).toContain(`${bin.slice(0, 5)} ${bin.slice(5)}`);
    expect(md).toContain('00100 = 4');
    expect(md).toContain('**19740** (= 0x4D1C)');
    expect(hex(19740)).toBe('0x4D1C');
    expect(md).toContain('9 · 2048 + 1308');
    // pagina non potenza di 2
    expect(vpnOf(1745, 600)).toBe(2);
    expect(offsetOf(1745, 600)).toBe(545);
    expect(md).toContain('VPN = 2 e offset = 545');
    // distrattori
    expect(9 + 1308).toBe(1317);
    expect(pagePhysical(9, 2048, 0)).toBe(18432);
    expect(18432 + 4).toBe(18436);
    for (const n of ['1317', '18432', '18436']) expect(md).toContain(n);
    const kb = translatePage(9500, 2000, { 4: 9 });
    expect(kb).toMatchObject({ vpn: 4, offset: 1500, physical: 19500 });
    expect(md).toContain('VPN 4, offset 1500 e fisico 19500');
  });

  it('pag-dimensioni', () => {
    const pb = pageBits(36, 8192);
    expect(pb).toEqual({ offsetBits: 13, vpnBits: 23 });
    expect(md).toContain('**13 bit**');
    expect(md).toContain('**23 bit**');
    expect(formatBytes(2 ** 36)).toBe('64 GiB');
    expect(md).toContain('spazio di 64 GiB');
    expect(numPages(2 ** 36, 8192)).toBe(8388608);
    expect(md).toContain('**8388608**');
    const frames = numFrames(2 ** 31, 8192);
    expect(frames).toBe(262144);
    expect(Math.log2(frames)).toBe(18);
    expect(md).toContain('**262144**');
    expect(md).toContain('usa 18 bit');
    const one = linearTableBytes(36, 8192, 8);
    expect(formatBytes(one)).toBe('64 MiB');
    expect(Math.log2(one)).toBe(26);
    expect(md).toContain('**64 MiB**');
    expect(formatBytes(12 * one)).toBe('768 MiB');
    expect(md).toContain('**768 MiB**');
    // distrattori
    expect(formatBytes(numPages(2 ** 36, 8192))).toBe('8 MiB');
    expect(formatBytes(2 ** 13 * 8)).toBe('64 KiB');
    expect(md).toContain('8 MiB');
    expect(md).toContain('64 KiB');
    expect((one / 1e6).toFixed(1)).toBe('67.1');
    expect(((12 * one) / 1e6).toFixed(1)).toBe('805.3');
    expect(md).toContain('67.1 MB');
    expect(md).toContain('805.3 MB');
  });
});

describe('guida tlb', () => {
  const md = tlb;

  it('tlb-emat', () => {
    expect(ematHit(10, 90)).toBe(100);
    expect(ematMiss(10, 90, 1)).toBe(190);
    expect(ematMiss(10, 90, 3)).toBe(370);
    expect(n2(emat(0.95, 10, 90, 1))).toBe(104.5);
    expect(n2(emat(0.95, 10, 90, 3))).toBe(113.5);
    expect(n2(emat(0.9, 10, 90, 3))).toBe(127);
    for (const s of ['**104.5 ns**', '**113.5 ns**', '**127 ns**', '= **370 ns**']) {
      expect(md).toContain(s);
    }
    expect(md).toContain('10 + 2 · 90 = 190 ns');
    expect(md).toContain('10 + 4 · 90 = **370 ns**');
    const h = hitRateFor(127, 10, 90, 3);
    expect(h).toBeCloseTo(0.9, 10);
    expect(243 / 270).toBeCloseTo(0.9, 10);
    expect(md).toContain('(370 − 127) / (370 − 100) = 243 / 270 = 0.9');
    // distrattori (3 livelli, h = 0.9)
    const hh = 0.9;
    expect(n2(hh * 100 + (1 - hh) * (10 + 3 * 90))).toBe(118);
    expect(n2(hh * 90 + (1 - hh) * 4 * 90)).toBe(117);
    expect(n2((1 - hh) * 100 + hh * 370)).toBe(343);
    expect(n2(emat(hh, 10, 90, 1))).toBe(109);
    expect(n2(100 * (1 - h))).toBe(10);
    for (const s of ['118 ns', '117 ns', '343 ns', '109 ns', '10 % invece di 90 %']) {
      expect(md).toContain(s);
    }
    expect(127 / 1000).toBe(0.127);
    expect(md).toContain('0.127 µs');
  });

  it('tlb-multilivello', () => {
    const g = ptGeometry({ vaBits: 40, pageBytes: 4096, pteBytes: 8 });
    expect(g).toMatchObject({
      offsetBits: 12,
      vpnBits: 28,
      entriesPerPage: 512,
      fullIndexBits: 9,
      levels: 4,
      bitsPerLevel: [1, 9, 9, 9],
    });
    for (const s of ['**28 bit**', '**512**', '**9 bit**', '⌈28 / 9⌉ = **4**', '**1**, 9, 9, 9']) {
      expect(md).toContain(s);
    }
    expect(md).toContain('28 − 3 · 9 = 1');
    expect(formatBytes(linearPt(g))).toBe('2 GiB');
    expect(md).toContain('**2 GiB**');
    const u = multiLevelUsage(g, 1500);
    expect(u.tablesPerLevel).toEqual([1, 1, 1, 3]);
    expect(u.totalTables).toBe(6);
    expect(formatBytes(u.totalBytes)).toBe('24 KiB');
    expect(md).toContain('⌈1500 / 512⌉ = **3**');
    expect(md).toContain('1, 1, 1, 3');
    expect(md).toContain('**6 tabelle · 4 KiB = 24 KiB**');
    expect(ematMiss(10, 90, g.levels) / 90 - 10 / 90).toBeCloseTo(5, 10);
    expect(md).toContain('L + 1 = 5 accessi');
    // distrattori
    expect(Math.floor(g.vpnBits / g.fullIndexBits)).toBe(3);
    expect(Math.ceil(40 / g.fullIndexBits)).toBe(5);
    expect(formatBytes(3 * 4096)).toBe('12 KiB');
    expect(formatBytes(u.totalBytes - 4096)).toBe('20 KiB');
    expect(1500 * 8).toBe(12000);
    for (const s of ['⌊28 / 9⌋ = 3', '⌈40 / 9⌉ = 5', '12 KiB', '20 KiB', '12000 B']) {
      expect(md).toContain(s);
    }
  });

  it('tlb-array', () => {
    const base = 84992;
    expect(hex(base)).toBe('0x14C00');
    expect(md).toContain('84992 (= 0x14C00)');
    expect(Math.floor(base / 4096)).toBe(20);
    expect(base % 4096).toBe(3072);
    expect((4096 - 3072) / 8).toBe(128);
    expect(1000 - 128).toBe(872);
    expect(872 - 512).toBe(360);
    const lin = simulateArray({ base, elemBytes: 8, count: 1000, pageBytes: 4096 });
    expect(lin).toMatchObject({ misses: 3, hits: 997, hitRate: 0.997, distinctPages: 3 });
    for (const s of [
      '4096 / 8 = 512',
      'ne restano 128',
      'Gli altri 872',
      'pagina 21 (512)',
      '(360)',
    ]) {
      expect(md).toContain(s);
    }
    expect(md).toContain('pagine distinte = **3**');
    expect(md).toContain('**997**');
    expect(md).toContain('**99.7 %**');
    expect(Math.ceil(8000 / 4096)).toBe(2);
    expect(md).toContain('2 pagine invece di 3');
    expect(n2(100 - lin.hitRate * 100)).toBe(0.3);
    expect(md).toContain('0.3 %');
    const arr = { base: 0, elemBytes: 8, count: 6, stride: 512, pageBytes: 4096, passes: 2 };
    expect(512 * 8).toBe(4096);
    const small = simulateArray({ ...arr, tlbEntries: 4 });
    const big = simulateArray({ ...arr, tlbEntries: 6 });
    expect(small).toMatchObject({ misses: 12, hits: 0, distinctPages: 6 });
    expect(big).toMatchObject({ misses: 6, hits: 6, hitRate: 0.5 });
    expect(md).toContain('**12 miss**');
    expect(md).toContain('**6 miss**, **6 hit**, hit rate **50 %**');
  });

  it('vm-eat', () => {
    expect(toNs(8, 'ms')).toBe(8000000);
    expect(md).toContain('8 ms = 8000000 ns');
    const p = 1 / 5000;
    expect(p).toBe(0.0002);
    const e = eat(p, 100, 8000000);
    expect(n2(e)).toBe(1699.98);
    expect(n2(p * 8000000)).toBe(1600);
    expect(n2((1 - p) * 100)).toBe(99.98);
    expect(md).toContain('1600 + 99.98 = **1699.98 ns**');
    expect(md).toContain('p = 1/5000 = 0.0002');
    const pm = maxFaultRate(100, 8000000, 0.1);
    expect(n2(pm * 1e6)).toBe(1.25);
    expect(8000000 - 100).toBe(7999900);
    expect(md).toContain('10 / 7999900');
    expect(md).toContain('**1.25 fault ogni milione di accessi**');
    // distrattori
    expect(n2(eat(p, 100, 8))).toBe(99.98);
    expect(n2(100 + p * 8000000)).toBe(1700);
    expect(md).toContain('1700 ns');
    expect(md).toContain('restano 1600 ns');
    expect(n2(e / 1000)).toBe(1.7);
    expect(md).toContain('circa 1.7 µs');
  });
});

describe('guida rimpiazzo', () => {
  const md = rimpiazzo;
  const refs = [5, 1, 5, 4, 3, 1, 3, 5, 4, 1, 3, 2];
  const [fifo, lru, opt, clock] = REPL_POLICIES.map((p) => simulate(refs, 3, p));

  const esito = (s: ReplStep) =>
    s.hit ? 'hit' : s.victim === null ? 'fault' : `fault, sfratta ${s.victim}`;
  const cell = (s: ReplStep) =>
    `${s.frames.map((p) => (p === null ? '–' : p)).join(' ')} · ${esito(s)}`;

  it('stringa e tabella comparata FIFO/LRU/OPT', () => {
    expect(md).toContain('5, 1, 5, 4, 3, 1, 3, 5, 4, 1, 3, 2');
    fifo!.steps.forEach((s, i) => {
      const row = `| ${s.index + 1} | ${s.page} | ${cell(s)} | ${cell(lru!.steps[i]!)} | ${cell(opt!.steps[i]!)} |`;
      expect(md, row).toContain(row);
    });
  });

  it('tabella Clock con use bit e lancetta', () => {
    clock!.steps.forEach((s) => {
      const fr = s.frames.map((p, i) => (p === null ? '–' : `${p}(${s.useBits![i]})`)).join(' ');
      const row = `| ${s.index + 1} | ${s.page} | ${fr} | ${esito(s)} | ${s.hand} |`;
      expect(md, row).toContain(row);
    });
  });

  it('riepilogo e vittime citate', () => {
    const pct = (x: number) => (x * 100).toFixed(1);
    const rows: [string, typeof fifo][] = [
      ['FIFO', fifo],
      ['LRU', lru],
      ['OPT', opt],
      ['Clock', clock],
    ];
    for (const [name, r] of rows) {
      const row = `| ${name} | ${r!.faults} | ${r!.hits} | ${pct(r!.hitRate)} % | {${r!.finalSet.join(', ')}} |`;
      expect(md, row).toContain(row);
    }
    expect([fifo, lru, opt, clock].map((r) => r!.faults)).toEqual([7, 10, 6, 9]);
    expect(Math.min(...[fifo, lru, opt, clock].map((r) => r!.faults))).toBe(opt!.faults);
    const v = [fifo, lru, opt, clock].map((r) => r!.steps[4]!.victim);
    expect(v).toEqual([5, 1, 4, 5]);
    expect(md).toContain('FIFO sfratta 5, LRU sfratta 1, OPT sfratta 4, Clock sfratta 5');
    // distrattori
    expect(fifo!.faults - 3).toBe(4);
    expect(md).toContain('4 fault invece di 7');
    expect(pct(1 - fifo!.hitRate)).toBe('58.3');
    expect(md).toContain('41.7 % e 58.3 %');
  });
});

describe('guida.tlb: copertura', () => {
  it('numeri dell’esempio', () => {
    expect(tlb).toContain(`128 · 4 KiB = **${pow2Bytes(7 + 12)}**`);
    expect(tlb).toContain(`128 · 2 MiB = **${pow2Bytes(7 + 21)}**`);
    expect(tlb).toMatch(new RegExp(`\\| ${(3 * 1024) / 4} +\\| non basta`));
    expect(tlb).toMatch(new RegExp(`\\| ${Math.ceil(3 / 2)} +\\| basta`));
    expect(tlb).toContain(`0.5 + 32 = **${((128 * 4) / 1024 + 16 * 2).toFixed(2)} MiB**`);
  });
});
