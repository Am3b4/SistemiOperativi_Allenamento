// Compila ed esegue gli snippet degli item `c.output` di 1-3.ts e confronta lo stdout con la risposta.
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { BANK } from './1-3';

const gccDisponibile = spawnSync('gcc', ['--version']).status === 0;
const strip = (s: string): string => s.replace(/`/g, '').trim();
const items = BANK.filter((b) => b.kind === 'c.output');

describe.skipIf(!gccDisponibile)('c.output: snippet C di 1-3.ts', () => {
  let dir = '';
  beforeAll(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cout-'));
  });
  afterAll(() => {
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it('ci sono almeno 8 item c.output', () => {
    expect(items.length).toBeGreaterThanOrEqual(8);
  });

  for (const item of items) {
    it(`${item.id}: l'output coincide con la risposta`, () => {
      const m = /```c\n([\s\S]*?)```/.exec(item.stem);
      expect(m, 'blocco c mancante').not.toBeNull();
      const src = path.join(dir, `${item.id.replace(/:/g, '_')}.c`);
      const exe = src.replace(/\.c$/, process.platform === 'win32' ? '.exe' : '.out');
      fs.writeFileSync(src, m![1]!);
      execFileSync('gcc', ['-std=c99', '-Wall', '-o', exe, src], { stdio: 'pipe' });
      const out = execFileSync(exe, { encoding: 'utf8' }).trim();
      expect(out.split('\n').length, 'una sola riga').toBe(1);
      expect(out).toBe(strip(item.answer));
      for (const d of item.distractors) expect(strip(d), `distrattore ${d}`).not.toBe(out);
    });
  }
});
