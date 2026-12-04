import { describe, expect, it } from 'vitest';
import {
  GiB,
  KiB,
  MiB,
  accessesForBlock,
  computeLayout,
  inodeLocation,
  ioCreate,
  ioOpen,
  ioWrite,
  journalWrites,
  levelOfBlock,
  levelOfByte,
  maxBlocks,
  maxFileBytes,
  maxFiles,
  pointerBlocksOf,
  ptrsPerBlock,
  readBlocksCount,
  simulateFd,
  type FdOp,
  type InodeGeom,
  type IoGeom,
} from './filesystem';

const F = [{ name: 'a', size: 100 }];

describe('simulateFd', () => {
  it('due open separate: offset indipendenti', () => {
    const ops: FdOp[] = [
      { op: 'open', p: 'P', file: 'a' },
      { op: 'read', p: 'P', fd: 3, n: 10 },
      { op: 'open', p: 'P', file: 'a' },
      { op: 'read', p: 'P', fd: 4, n: 7 },
    ];
    const r = simulateFd(F, ops);
    expect(r.rets).toEqual([3, 10, 4, 7]);
    expect(r.fdTables.P[3]!.offset).toBe(10);
    expect(r.fdTables.P[4]!.offset).toBe(7);
    expect(simulateFd(F, ops, { shareOnOpen: true }).fdTables.P[3]!.offset).toBe(17);
  });

  it("fork e dup condividono l'offset", () => {
    const ops: FdOp[] = [
      { op: 'open', p: 'P', file: 'a' },
      { op: 'fork' },
      { op: 'read', p: 'F', fd: 3, n: 30 },
      { op: 'dup', p: 'P', fd: 3 },
      { op: 'read', p: 'P', fd: 4, n: 5 },
    ];
    const r = simulateFd(F, ops);
    expect(r.fdTables.P[3]!.offset).toBe(35);
    expect(r.fdTables.F[3]!.offset).toBe(35);
    const bad = simulateFd(F, ops, { shareOnFork: false, shareOnDup: false });
    expect(bad.fdTables.P[3]!.offset).toBe(0);
    expect(bad.fdTables.F[3]!.offset).toBe(30);
  });

  it('numero di fd: il più basso libero e dup2', () => {
    const ops: FdOp[] = [
      { op: 'close', p: 'P', fd: 1 },
      { op: 'open', p: 'P', file: 'a' },
      { op: 'dup', p: 'P', fd: 1 },
      { op: 'dup2', p: 'P', fd: 1, newfd: 7 },
      { op: 'close', p: 'P', fd: 0 },
      { op: 'dup', p: 'P', fd: 7 },
    ];
    expect(simulateFd(F, ops).rets).toEqual([0, 1, 3, 7, 0, 0]);
  });

  it('read taglia a EOF', () => {
    const r = simulateFd(F, [
      { op: 'open', p: 'P', file: 'a' },
      { op: 'lseek', p: 'P', fd: 3, pos: 95 },
      { op: 'read', p: 'P', fd: 3, n: 20 },
      { op: 'read', p: 'P', fd: 3, n: 20 },
    ]);
    expect(r.rets).toEqual([3, 95, 5, 0]);
  });

  it('link, symlink, unlink e dati ancora raggiungibili', () => {
    const ops: FdOp[] = [
      { op: 'link', p: 'P', from: 'a', to: 'b' },
      { op: 'symlink', p: 'P', target: 'a', name: 's' },
      { op: 'unlink', p: 'P', name: 'a' },
      { op: 'open', p: 'P', file: 's' },
      { op: 'open', p: 'P', file: 'b' },
    ];
    const r = simulateFd(F, ops);
    expect(r.inodes[0]!.links).toBe(1);
    expect(r.rets.slice(3)).toEqual([-1, 3]);
    expect(simulateFd(F, ops, { symlinkCounts: true }).inodes[0]!.links).toBe(2);
  });

  it('inode con link count 0 ma fd aperto resta vivo finché non si chiude', () => {
    const open: FdOp[] = [
      { op: 'open', p: 'P', file: 'a' },
      { op: 'unlink', p: 'P', name: 'a' },
      { op: 'read', p: 'P', fd: 3, n: 8 },
    ];
    const r = simulateFd(F, open);
    expect(r.rets[2]).toBe(8);
    expect(r.inodes[0]).toMatchObject({ links: 0, alive: true });
    const c = simulateFd(F, [...open, { op: 'close', p: 'P', fd: 3 }]);
    expect(c.inodes[0]!.alive).toBe(false);
  });

  it("errori d'uso", () => {
    expect(() => simulateFd(F, [{ op: 'read', p: 'P', fd: 5, n: 1 }])).toThrow();
    expect(() => simulateFd(F, [{ op: 'close', p: 'F', fd: 1 }])).toThrow();
  });
});

describe('geometria inode', () => {
  const g: InodeGeom = { blockSize: 4 * KiB, ptrSize: 4, direct: 12, levels: 3 };

  it('P e dimensione massima (riferimento: 12 diretti, B=4 KiB, p=4)', () => {
    expect(ptrsPerBlock(g)).toBe(1024);
    expect(maxFileBytes({ ...g, levels: 0 })).toBe(48 * KiB);
    expect(maxFileBytes({ ...g, levels: 1 })).toBe((12 + 1024) * 4 * KiB);
    expect(maxFileBytes({ ...g, levels: 2 })).toBe((12 + 1024 + 1024 ** 2) * 4096);
    expect(maxBlocks(g)).toBe(12 + 1024 + 1024 ** 2 + 1024 ** 3);
    expect(maxFileBytes({ ...g, levels: 2 }) / GiB).toBeCloseTo(4.0, 2);
  });

  it('livello del blocco/byte ai confini', () => {
    expect(levelOfBlock(g, 11)).toBe(0);
    expect(levelOfBlock(g, 12)).toBe(1);
    expect(levelOfBlock(g, 12 + 1023)).toBe(1);
    expect(levelOfBlock(g, 12 + 1024)).toBe(2);
    expect(levelOfBlock(g, 12 + 1024 + 1024 ** 2)).toBe(3);
    expect(levelOfBlock({ ...g, levels: 1 }, 12 + 1024)).toBeNull();
    expect(levelOfByte(g, 48 * KiB - 1)).toBe(0);
    expect(levelOfByte(g, 48 * KiB)).toBe(1);
    expect(levelOfByte(g, 4 * MiB + 48 * KiB)).toBe(2);
  });

  it('accessi per leggere un blocco', () => {
    expect(accessesForBlock(g, 3)).toBe(1);
    expect(accessesForBlock(g, 500)).toBe(2);
    expect(accessesForBlock(g, 5000)).toBe(3);
    expect(accessesForBlock(g, 2_000_000)).toBe(4);
  });

  it('read di k blocchi: i puntatori condivisi si leggono una volta', () => {
    expect(readBlocksCount(g, 0, 4)).toBe(4);
    expect(readBlocksCount(g, 10, 5)).toBe(5 + 1); // 10,11 diretti; 12..14 via singolo
    expect(readBlocksCount(g, 1040, 4)).toBe(4 + 2); // doppio: top + un secondo livello
    expect(readBlocksCount(g, 12 + 1024 + 1022, 4)).toBe(4 + 3); // attraversa due secondi livelli
    expect(pointerBlocksOf(g, 12 + 1024).length).toBe(2);
  });

  it("posizione dell'inode", () => {
    // inode 21, 256 B, B=4096, tabella dal blocco 3: byte 5376 → blocco 4, offset 1280
    expect(inodeLocation(21, 3, 256, 4096)).toEqual({ block: 4, offset: 1280, sector: 4 * 8 + 2 });
    expect(inodeLocation(0, 3, 256, 4096).block).toBe(3);
    expect(inodeLocation(16, 3, 256, 4096)).toMatchObject({ block: 4, offset: 0 });
  });
});

describe('layout', () => {
  it('64 blocchi da 4 KiB, 80 inode da 256 B', () => {
    const l = computeLayout({ totalBlocks: 64, blockSize: 4096, inodes: 80, inodeSize: 256 });
    expect(l.inodesPerBlock).toBe(16);
    expect(l.inodeTableBlocks).toBe(5);
    expect(l.inodeBitmapBlocks).toBe(1);
    expect(l.dataBitmapBlocks).toBe(1);
    expect(l.inodeTableStart).toBe(3);
    expect(l.dataStart).toBe(8);
    expect(l.dataBlocks).toBe(56);
    expect(maxFiles({ totalBlocks: 64, blockSize: 4096, inodes: 80, inodeSize: 256 })).toBe(56);
  });

  it('data bitmap su più blocchi', () => {
    const p = { totalBlocks: 40000, blockSize: 1024, inodes: 1024, inodeSize: 128 };
    const l = computeLayout(p);
    expect(l.inodeTableBlocks).toBe(128);
    expect(l.dataBitmapBlocks).toBe(5);
    // i bit coprono la data region
    expect(l.dataBitmapBlocks * 8192).toBeGreaterThanOrEqual(l.dataBlocks);
    expect((l.dataBitmapBlocks - 1) * 8192).toBeLessThan(l.dataBlocks);
    expect(l.dataStart + l.dataBlocks).toBe(p.totalBlocks);
  });

  it('proprietà: regioni contigue e bitmap sufficienti', () => {
    for (let t = 200; t < 70000; t += 1999) {
      const p = { totalBlocks: t, blockSize: 1024, inodes: 512, inodeSize: 128 };
      const l = computeLayout(p);
      expect(l.inodeBitmapStart).toBe(1);
      expect(l.dataBitmapStart).toBe(1 + l.inodeBitmapBlocks);
      expect(l.inodeTableStart).toBe(l.dataBitmapStart + l.dataBitmapBlocks);
      expect(l.dataStart).toBe(l.inodeTableStart + l.inodeTableBlocks);
      expect(l.dataBitmapBlocks * 8192).toBeGreaterThanOrEqual(l.dataBlocks);
    }
  });

  it('disco troppo piccolo', () => {
    expect(() =>
      computeLayout({ totalBlocks: 4, blockSize: 4096, inodes: 160, inodeSize: 256 }),
    ).toThrow();
  });
});

describe('conteggio I/O', () => {
  const g: IoGeom = { tableStart: 3, inodesPerBlock: 16, inodeBitmap: 1, dataBitmap: 2 };
  // radice inode 2 (dati blocco 20), dir inode 10 (dati 21), dir inode 40 (dati 22), file inode 70
  const dirs = [
    { inode: 2, data: 20 },
    { inode: 10, data: 21 },
    { inode: 40, data: 22 },
  ];

  it('open: inode 2 e 10 nello stesso blocco si leggono una volta', () => {
    const r = ioOpen(g, dirs, 70);
    // blocchi inode: 3, 3, 5 (40/16=2), file 70/16=4 → 7
    expect(r).toEqual(['b3', 'b20', 'b21', 'b5', 'b22', 'b7']);
    expect(r.length).toBe(2 * dirs.length + 1 - 1);
  });

  it('open con cache: nessuna lettura per i blocchi già in memoria', () => {
    const warm = new Set(['b3', 'b20', 'b21']);
    expect(ioOpen(g, dirs, 70, warm)).toEqual(['b5', 'b22', 'b7']);
  });

  it('creat: 6 letture e 4 scritture quando i blocchi sono tutti distinti', () => {
    const r = ioCreate(g, dirs, 50); // nuovo inode 50 → blocco 6
    expect(r.reads).toEqual(['b3', 'b20', 'b21', 'b5', 'b22', 'b1', 'b6']);
    expect(r.writes).toEqual(['b1', 'b6', 'b22', 'b5']);
  });

  it('creat: nuovo inode nel blocco del padre → 3 scritture e una lettura in meno', () => {
    const r = ioCreate(g, dirs, 41); // blocco 5, come la directory padre
    expect(r.reads.length).toBe(6);
    expect(r.writes).toEqual(['b1', 'b5', 'b22']);
  });

  it('write e journal', () => {
    expect(ioWrite('append', 1)).toEqual({ reads: 1, writes: 3 });
    expect(ioWrite('append', 4)).toEqual({ reads: 1, writes: 6 });
    expect(ioWrite('overwrite', 1)).toEqual({ reads: 0, writes: 2 });
    expect(ioWrite('partial', 1)).toEqual({ reads: 1, writes: 2 });
    expect(journalWrites(4, 0, 'metadata')).toBe(10); // create: TxB+4+TxE+4
    expect(journalWrites(2, 1, 'metadata')).toBe(2 * 2 + 2 + 1);
    expect(journalWrites(2, 1, 'data')).toBe(2 * 3 + 2);
  });
});
