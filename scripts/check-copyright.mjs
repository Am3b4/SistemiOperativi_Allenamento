// Fallisce (exit 1) se git traccia materiale del corso, PDF o pagine web salvate.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { findViolations, missingIgnores } from './copyright-rules.mjs';

const files = execFileSync(
  'git',
  ['ls-files', '-z', '--cached', '--others', '--exclude-standard'],
  {
    encoding: 'utf8',
  },
)
  .split('\0')
  .filter(Boolean);

const problems = [
  ...findViolations(files),
  ...missingIgnores(readFileSync('.gitignore', 'utf8')).map((r) => `.gitignore: manca "${r}"`),
];

if (problems.length > 0) {
  console.error('Controllo copyright FALLITO:');
  for (const p of problems) console.error(`  - ${p}`);
  process.exit(1);
}
console.log(`Controllo copyright OK (${files.length} file controllati).`);
