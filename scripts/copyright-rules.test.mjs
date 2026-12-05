import { describe, expect, it } from 'vitest';
import { findViolations, missingIgnores } from './copyright-rules.mjs';

describe('findViolations', () => {
  it('accetta i file del progetto', () => {
    expect(
      findViolations([
        'index.html',
        'src/main.tsx',
        'docs/CATALOGO-FEATURE.md',
        'public/icon-192.png',
        'public/icon-512.png',
        'public/apple-touch-icon.png',
      ]),
    ).toEqual([]);
  });

  it('rifiuta cartelle del corso, PDF, immagini raster e pagine salvate', () => {
    const v = findViolations([
      'Esami/2025-01-15.pdf',
      'Lezioni/lez1.pdf',
      '.local/testi/lez1.txt',
      'public/slide.PDF',
      'public/other.png',
      'tmp/page1.png',
      'docs/pagina.html',
    ]);
    expect(v).toHaveLength(7);
  });
});

describe('missingIgnores', () => {
  it('rileva voci mancanti in .gitignore', () => {
    expect(
      missingIgnores('/Lezioni/\n/Libro/\n/Pagine/\n/Esami/\n/Esercizi/\n/.local/\n*.pdf\n'),
    ).toEqual([]);
    expect(missingIgnores('/Lezioni/\n')).toContain('*.pdf');
  });
});
