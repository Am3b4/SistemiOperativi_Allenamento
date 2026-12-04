import { describe, expect, it } from 'vitest';
import { computeLayout } from '../engine/filesystem';
import { DIFFICULTIES, validateItem, type Difficulty } from '../engine/question';
import { rng } from '../engine/rng';
import { GENERATORS, fmtBin } from './fs';

const KINDS = ['fs.fd', 'fsi.inode', 'fsi.layout', 'fsi2.io'];

describe('famiglia fs: harness locale', () => {
  for (const kind of KINDS) {
    for (const d of DIFFICULTIES) {
      it(`${kind} d${d}: 200 seed validi, deterministici, con 3 note`, () => {
        for (let seed = 1; seed <= 200; seed++) {
          const a = GENERATORS[kind]!(rng(seed), d as Difficulty);
          const b = GENERATORS[kind]!(rng(seed), d as Difficulty);
          expect(b).toEqual(a);
          const errs = validateItem({ ...a, kind });
          expect(errs, `${kind} d${d} seed ${seed}: ${errs.join(', ')}`).toEqual([]);
          expect(a.difficulty).toBe(d);
          expect(a.notes?.length).toBe(3);
          expect(a.stem).not.toMatch(/\d,\d/);
        }
      });
    }
  }

  it('i quattro generatori sono registrati', () => {
    for (const k of KINDS) expect(GENERATORS[k]).toBeTypeOf('function');
  });

  it('fmtBin usa unità binarie', () => {
    expect(fmtBin(4144 * 1024)).toBe('4.05 MiB');
    expect(fmtBin(2 ** 30)).toBe('1 GiB');
    expect(fmtBin(512)).toBe('512 B');
  });

  it('layout di riferimento coerente con il motore', () => {
    const l = computeLayout({ totalBlocks: 64, blockSize: 4096, inodes: 80, inodeSize: 256 });
    expect(l.dataStart).toBe(8);
  });
});
