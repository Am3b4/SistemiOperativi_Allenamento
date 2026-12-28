// Verifica che i numeri degli esempi delle guide dell'area Persistenza coincidano con quelli dei motori.
import { describe, expect, it } from 'vitest';
import * as F from '../../src/engine/filesystem';
import * as S from '../../src/engine/storage-dev';
import { pow2Bytes } from '../../src/generators/brevi';
import { fmtBin } from '../../src/generators/fs';
import disco from './guida.disco.md?raw';
import fs from './guida.fs.md?raw';

const f2 = (x: number) => x.toFixed(2);
const f1 = (x: number) => x.toFixed(1);

describe('guida.disco', () => {
  it('struttura e ancore', () => {
    expect(disco).toMatch(/^# Guida: /);
    for (const a of ['quando', 'io-costi', 'disk-tempo', 'disk-scheduling', 'ssd-calcoli'])
      expect(disco).toContain(`{#${a}}`);
    for (const l of ['4-1', '4-2', '4-3']) expect(disco).toContain(`(#/teoria/${l})`);
  });

  it('io-costi', () => {
    const hz = 2e9;
    expect(disco).toContain(`${S.pollingCpuPct(50000, 400, hz)} %`);
    expect(disco).toContain(`${S.interruptCpuPct(10000, 3000, hz)} %`);
    expect(disco).toContain(`${50000 * 400} al secondo`);
    expect(disco).toContain(`${S.pioCycles(16 * 1024, 8, 2)} cicli`);
    expect(disco).toContain(`${(16 * 1024) / 8} parole`);
    const be = S.dmaBreakEvenBytes(6144, 4, 3);
    expect(disco).toContain(`${be} byte = **${be / 1024} KiB**`);
    expect(disco).toContain(`${6144 / 3} parole`);
    expect(disco).toContain(`**${S.pollingWastePct(6, 4)} %**`);
    const pv = S.pollVsInterrupt(4, 9);
    expect(pv.best).toBe('polling');
    expect(disco).toContain(`**${pv.savedUs} µs**`);
    // errori
    expect(disco).toContain(`${S.pollingCpuPct(50000, 400, 1e6)} %`);
    expect(disco).toContain(`${f1((4 / 6) * 100)} %`);
    expect(disco).toContain(`(${100 - S.pollingWastePct(6, 4)} %)`);
  });

  it('disk-tempo', () => {
    const rev = S.revolutionMs(7200);
    const rot = S.avgRotationMs(7200);
    const tr = S.transferMs(48, 120);
    const tio = S.ioTimeMs(6, 7200, 48, 120);
    expect(disco).toContain(`| ${f2(rev)} ms |`);
    expect(disco).toContain(`| ${f2(rot)} ms |`);
    expect(disco).toContain(`| ${f2(tr)} ms |`);
    expect(disco).toContain(`| ${f2(tio)} ms |`);
    expect(disco).toContain(`| ${f2(S.effectiveRateMBs(48, tio))} MB/s |`);
    const n = 20000 / 8;
    const t8 = S.ioTimeMs(6, 7200, 8, 120);
    expect(disco).toContain(`${n} richieste`);
    expect(disco).toContain(`${f2(S.transferMs(8, 120))} = ${f2(t8)} ms`);
    const rnd = n * t8;
    expect(disco).toContain(`${f2(rnd)} ms = **${f2(rnd / 1000)} s**`);
    const seq = 6 + rot + 20000 / 120;
    expect(disco).toContain(`**${f2(seq)} ms**`);
    expect(disco).toContain(`**${f1(rnd / seq)}**`);
    // errori
    expect(disco).toContain(`${f2(6 + rev + tr)} ms invece di ${f2(tio)} ms`);
    expect(disco).toContain(`(${f2(rot + tr)} ms)`);
    expect(disco).toContain(`(${f2(6 + tr)} ms)`);
    expect(disco).toContain(`(${f2((n * (rot + S.transferMs(8, 120))) / 1000)} s)`);
  });

  it('disk-scheduling', () => {
    const reqs = [22, 131, 75, 55, 118, 9, 90];
    const head = 60;
    const run = (a: S.DiskAlgo, d: S.DiskDir = 'up') => S.diskSchedule(a, head, d, reqs, 149);
    const arrows = (xs: number[]) => xs.join(' → ');
    const names: [S.DiskAlgo, string][] = [
      ['fcfs', 'FCFS'],
      ['sstf', 'SSTF'],
      ['scan', 'SCAN'],
      ['look', 'LOOK'],
      ['cscan', 'C-SCAN'],
      ['clook', 'C-LOOK'],
    ];
    for (const [a, name] of names) {
      const r = run(a);
      const pts = [head, ...r.path.map((s) => s.pos)];
      const terms = pts.slice(1).map((p, i) => Math.abs(p - pts[i]!));
      expect(disco).toContain(`| ${name} | ${arrows(pts)} | ${terms.join(' + ')} | ${r.total} |`);
    }
    expect(disco).toContain(`${arrows(run('scan').order.map(Number))}`.replace(/ → /g, ', '));
    expect(disco).toContain(arrows(run('look').order).replace(/ → /g, ', '));
    expect(disco).toContain(arrows(run('cscan').order).replace(/ → /g, ', '));
    expect(run('clook').order).toEqual(run('cscan').order);
    expect(disco).toContain(`**${run('clook').order[2]}**`);
    // errori
    expect(disco).toContain(
      `SCAN farebbe ${run('scan', 'down').total} e LOOK ${run('look', 'down').total}`,
    );
    expect(disco).toContain(
      `scenderebbero a ${run('cscan').total - run('cscan').jump} e ${run('clook').total - run('clook').jump}`,
    );
    expect(disco).toContain(`invece di ${run('scan').total} e ${run('look').total}`);
  });

  it('ssd-calcoli', () => {
    const w = S.wafFromBlock(128, 96);
    expect(disco).toContain(`${128 - 96} pagine`);
    expect(disco).toContain(`${96} + ${32} = ${128}`);
    expect(disco).toContain(`${128} / ${32} = **${w}**`);
    const y = S.enduranceYears(3000, 512, 150, 3);
    expect(disco).toContain(`**${f2(y)} anni**`);
    expect(disco).toContain(`**${S.tbw(3000, 512, 3)} TB**`);
    expect(disco).toContain(`**${S.iops(6, 125)} IOPS**`);
    expect(disco).toContain(`**${S.iops(6, 125, 40000)}**`);
    expect(disco).toContain(`**${S.queueDepthFor(200000, 80)}**`);
    // errori
    expect(disco).toContain(`(darebbe ${f2(128 / 96)})`);
    expect(disco).toContain(`(${96 / 32}, manca`);
    expect(disco).toContain(`(${32 / 128})`);
    expect(disco).toContain(`(${f2(y * 3)} anni invece di ${f2(y)})`);
    expect(disco).toContain(`(${(6 / 125) * 1e3} IOPS)`);
    expect(disco).toContain(`(${S.tbw(3000, 512, 3) * 1000} GB)`);
  });
});

describe('guida.fs', () => {
  it('struttura e ancore', () => {
    expect(fs).toMatch(/^# Guida: /);
    for (const a of ['quando', 'fs-fd', 'fsi-inode', 'fsi-layout', 'fsi2-io'])
      expect(fs).toContain(`{#${a}}`);
    for (const l of ['4-4', '4-5', '4-5b']) expect(fs).toContain(`(#/teoria/${l})`);
  });

  it('fs-fd', () => {
    const files = [{ name: 'dati.txt', size: 60 }];
    const ops: F.FdOp[] = [
      { op: 'open', p: 'P', file: 'dati.txt' },
      { op: 'read', p: 'P', fd: 3, n: 20 },
      { op: 'dup', p: 'P', fd: 3 },
      { op: 'read', p: 'P', fd: 4, n: 15 },
      { op: 'open', p: 'P', file: 'dati.txt' },
      { op: 'read', p: 'P', fd: 5, n: 10 },
      { op: 'fork' },
      { op: 'read', p: 'F', fd: 3, n: 10 },
      { op: 'read', p: 'P', fd: 3, n: 5 },
      { op: 'close', p: 'P', fd: 4 },
      { op: 'open', p: 'P', file: 'dati.txt' },
    ];
    const s = F.simulateFd(files, ops);
    expect(s.rets).toEqual([3, 20, 4, 15, 5, 10, 0, 10, 5, 0, 4]);
    s.rets.forEach((v, i) => {
      if (['open', 'dup', 'read', 'fork', 'close'].includes(ops[i]!.op))
        expect(fs).toMatch(new RegExp(`\\| ${i + 1} \\| .*\\| ${v} \\|`));
    });
    expect(s.fdTables.P[3]!.offset).toBe(50);
    expect(s.fdTables.F[3]!.offset).toBe(50);
    expect(s.fdTables.P[4]!.offset).toBe(0);
    expect(fs).toContain(`offset di \`a\` del padre»: **${s.fdTables.P[3]!.offset}**`);
    expect(fs).toContain(`(anche quello del figlio è ${s.fdTables.F[3]!.offset})`);
    expect(fs).toContain(`offset della voce A = ${s.fdTables.P[5]!.offset + 10}`);
    // errori
    const noFork = F.simulateFd(files, ops, { shareOnFork: false });
    const noDup = F.simulateFd(files, ops, { shareOnDup: false });
    expect(fs).toContain(`sarebbe ${noFork.fdTables.P[3]!.offset} invece di 50`);
    expect(fs).toContain(`risulterebbe ${noDup.fdTables.P[3]!.offset} invece di 50`);
    // link
    const lops: F.FdOp[] = [
      { op: 'link', p: 'P', from: 'dati.txt', to: 'copia.txt' },
      { op: 'symlink', p: 'P', target: 'dati.txt', name: 'sim.lnk' },
      { op: 'unlink', p: 'P', name: 'dati.txt' },
      { op: 'open', p: 'P', file: 'copia.txt' },
      { op: 'open', p: 'P', file: 'sim.lnk' },
      { op: 'unlink', p: 'P', name: 'copia.txt' },
    ];
    const links = (n: number, o = {}) => F.simulateFd(files, lops.slice(0, n), o).inodes[0]!;
    expect(links(1).links).toBe(2);
    expect(links(2).links).toBe(2);
    expect(links(3).links).toBe(1);
    const l6 = F.simulateFd(files, lops);
    expect(l6.rets[3]).toBe(3);
    expect(l6.rets[4]).toBe(-1);
    expect(l6.inodes[0]!.links).toBe(0);
    expect(l6.inodes[0]!.alive).toBe(true);
    expect(fs).toContain(`link count a **${links(1).links}**`);
    expect(fs).toContain(`lo lascia a **${links(2).links}**`);
    expect(fs).toContain(`lo porta a **${links(3).links}**`);
    expect(fs).toContain(`restituisce **${l6.rets[3]}**`);
    expect(fs).toContain(`restituisce **−1**`);
    expect(fs).toContain(`link count a **${l6.inodes[0]!.links}**`);
    expect(links(2, { symlinkCounts: true }).links).toBe(3);
    expect(fs).toContain('darebbe 3 invece di 2');
  });

  it('fsi-inode', () => {
    const g: F.InodeGeom = { blockSize: 2048, ptrSize: 4, direct: 10, levels: 2 };
    const P = F.ptrsPerBlock(g);
    expect(fs).toContain(`P = 2048 / 4 = ${P}`);
    expect(fs).toContain(`10 + ${P} + ${P ** 2} = **${F.maxBlocks(g)}**`);
    const max = F.maxFileBytes(g);
    expect(fs).toContain(`${F.maxBlocks(g)} × 2048 = ${max} byte = **${fmtBin(max)}**`);
    const g1: F.InodeGeom = { ...g, levels: 1 };
    expect(fs).toContain(`10 + 512 = ${F.maxBlocks(g1)} blocchi = ${fmtBin(F.maxFileBytes(g1))}`);
    // livelli e accessi
    expect(F.levelOfBlock(g, 350)).toBe(1);
    expect(F.accessesForBlock(g, 350)).toBe(2);
    expect(F.levelOfBlock(g, 1000)).toBe(2);
    expect(F.accessesForBlock(g, 1000)).toBe(3);
    expect(F.levelOfByte(g, 700 * 1024)).toBe(1);
    expect(F.levelOfByte(g, 2000 * 1024)).toBe(2);
    expect(fs).toContain(`Blocco logico = 700 / 2 = ${(700 * 1024) / 2048}`);
    expect(fs).toContain(`Diretti 0–${g.direct - 1}, singolo ${g.direct}–${g.direct + P - 1}`);
    expect(fs).toContain(`**${F.accessesForBlock(g, 350)} accessi**`);
    expect(fs).toContain(
      `Blocco ${(2000 * 1024) / 2048}: oltre ${g.direct + P - 1} e fino a ${F.maxBlocks(g) - 1}`,
    );
    expect(fs).toContain(`**${F.accessesForBlock(g, 1000)} accessi**`);
    // posizione inode
    const loc = F.inodeLocation(137, 4, 256, 4096);
    expect(loc).toEqual({ block: 12, offset: 2304, sector: 100 });
    expect(fs).toContain(`Byte = 137 × 256 = ${137 * 256}`);
    expect(fs).toContain(`⌊${137 * 256} / 4096⌋ = **${loc.block}**`);
    expect(fs).toContain(`mod 4096 = **${loc.offset}**`);
    expect(fs).toContain(`⌊${loc.offset} / 512⌋ = **${loc.sector}**`);
    // errori
    const dec = max / 1e6;
    expect(fs).toContain(`${dec.toFixed(2)} MB (decimali) al posto di ${fmtBin(max)}`);
    expect(fs).toContain(`darebbe ${fmtBin((P + P ** 2) * 2048)},`);
    expect(fs).toContain(`si otterrebbe ${fmtBin((10 + P) * 2048)}`);
    expect(fs).toContain(`(${F.accessesForBlock(g, 1000) + 1} accessi per il doppio)`);
    expect(fs).toContain(
      `(blocco ${F.inodeLocation(137, 0, 256, 4096).block} invece di ${loc.block})`,
    );
  });

  it('fsi-layout', () => {
    const p = { totalBlocks: 20000, blockSize: 1024, inodes: 300, inodeSize: 128 };
    const l = F.computeLayout(p);
    expect(l).toMatchObject({
      inodesPerBlock: 8,
      inodeTableBlocks: 38,
      inodeBitmapBlocks: 1,
      dataBitmapBlocks: 3,
      dataStart: 43,
      dataBlocks: 19957,
    });
    expect(fs).toContain(
      `| Inode bitmap | ⌈300 / 8192⌉ | ${l.inodeBitmapBlocks} (blocco ${l.inodeBitmapStart}) |`,
    );
    expect(fs).toContain(
      `| Data bitmap | ⌈${l.dataBlocks} / 8192⌉ | ${l.dataBitmapBlocks} (blocchi ${l.dataBitmapStart}–${l.inodeTableStart - 1}) |`,
    );
    expect(fs).toContain(
      `| Tabella inode | 1024 / 128 = ${l.inodesPerBlock} inode per blocco; ⌈300 / ${l.inodesPerBlock}⌉ | ${l.inodeTableBlocks} (blocchi ${l.inodeTableStart}–${l.dataStart - 1}) |`,
    );
    expect(fs).toContain(
      `| Data region | 20000 − ${l.dataStart} | ${l.dataBlocks} blocchi, dal blocco ${l.dataStart} |`,
    );
    expect(fs).toContain(`min(300, ${l.dataBlocks}) = **${F.maxFiles(p)}**`);
    // errori
    expect(fs).toContain(`⌊300 / 8⌋ = ${Math.floor(300 / l.inodesPerBlock)} blocchi`);
    expect(fs).toContain(`sarebbe ${1 + 1 + 1 + l.inodeTableBlocks} invece di ${l.dataStart}`);
    expect(fs).toContain(`dà ${p.totalBlocks - l.inodeTableBlocks} blocchi dati`);
  });

  it('fsi2-io', () => {
    const g: F.IoGeom = { tableStart: 3, inodesPerBlock: 8, inodeBitmap: 1, dataBitmap: 2 };
    const dirs: F.IoDir[] = [
      { inode: 2, data: 40 },
      { inode: 5, data: 41 },
      { inode: 11, data: 42 },
    ];
    dirs.forEach((d, i) => {
      const nome = ['`/`', '`home`', '`dati`'][i];
      expect(fs).toContain(
        `| ${nome} | ${d.inode} | ${F.inodeBlockId(g, d.inode).slice(1)} | ${d.data} |`,
      );
    });
    expect(fs).toContain(`L'inode 13 sta nel blocco ${F.inodeBlockId(g, 13).slice(1)}.`);
    const raw = F.lookupBlocks(g, dirs, 13).map((b) => b.slice(1));
    expect(fs).toContain(`Sequenza dei blocchi: ${raw.join(', ')}.`);
    const open = F.ioOpen(g, dirs, 13);
    expect(fs).toContain(`Senza ripetizioni: ${open.join(', ')} → **${open.length} letture**`);
    expect(fs).toContain(`2 × 3 + 1 darebbe ${2 * dirs.length + 1}`);
    const warm = new Set(F.lookupBlocks(g, dirs.slice(0, 2)));
    const rest = F.ioOpen(g, dirs, 13, warm);
    expect(fs).toContain(`restano da leggere ${rest.join(' e ')}: **${rest.length} letture**`);
    expect(F.inodeBlockId(g, 22)).toBe('b5');
    const c = F.ioCreate(g, dirs, 22);
    expect(fs).toContain(`letture ${c.reads.join(', ')} = **${c.reads.length}**`);
    expect(fs).toContain(`scritture ${c.writes.join(', ')} = **${c.writes.length}**`);
    expect(fs).toContain(`totale ${c.reads.length + c.writes.length}.`);
    const wa = F.ioWrite('append', 2);
    const wo = F.ioWrite('overwrite', 2);
    const wp = F.ioWrite('partial', 1);
    expect(fs).toContain(
      `**${wa.reads} lettura** e **${wa.writes} scritture** (${wa.reads + wa.writes} in totale)`,
    );
    expect(fs).toContain(`costa ${wo.writes} scritture`);
    expect(fs).toContain(`${wp.reads} lettura + ${wp.writes} scritture`);
    const tot = c.reads.length + c.writes.length + wa.reads + wa.writes;
    expect(fs).toContain(`11 + 5 = **${tot}**`);
    expect(fs).toContain(`(${c.reads.length} invece di ${open.length})`);
    // journaling
    const W = c.writes.length;
    const jm = F.journalWrites(W, 0, 'metadata');
    const wm = F.journalWrites(2, 2, 'metadata');
    const jd = F.journalWrites(W, 0, 'data');
    const wd = F.journalWrites(2, 2, 'data');
    expect(fs).toContain(`creat = 2 · ${W} + 2 = ${jm} scritture`);
    expect(fs).toContain(
      `write (2 metadati, 2 dati fuori dal journal) = 2 · 2 + 2 + 2 = ${wm}; totale **${jm + wm}**`,
    );
    expect(fs).toContain(
      `Data journaling: creat = ${jd}; write = 2 · 4 + 2 = ${wd}; totale **${jd + wd}**`,
    );
  });
});

describe('guida.fs: limiti dati dai bit', () => {
  it('volume, bitmap ed extent', () => {
    expect(fs).toContain(`**${pow2Bytes(30 + 11)}**`);
    expect(pow2Bytes(36)).toBe('64 GiB');
    expect(fs).toContain(`**${36 - 12} bit**`);
    expect(fs).toContain(`**${pow2Bytes(2 * 12 + 3)}**`);
    expect(fs).toContain(`**${pow2Bytes(2 + 15 + 12)}**`);
    expect(fs).toContain(`= **${pow2Bytes(32 + 12)}**`);
    expect(fs).toContain(`= **${pow2Bytes(48 + 12)}**`);
  });
});
