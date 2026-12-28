import { describe, expect, it } from 'vitest';
import {
  anchorsOf,
  normalize,
  queryTerms,
  searchSections,
  splitSections,
  stripMarkdown,
  titleOf,
} from './textsearch';

const DOC = `# Lez. 9.9 — Prova

Rif.: Lez. 9.9

Introduzione con **grassetto**.

## Unità di misura {#unita}

Le unità binarie usano potenze di 2: 2<sup>10</sup> = 1024.

\`\`\`c
// ## Non è un titolo {#finta}
int x = 0;
\`\`\`

### Perché l'attesa {#attesa}

Il tempo d’attesa è turnaround − burst. Vedi [la guida](#/guide/scheduling).

| a | b |
|---|---|
| min_gran | 2 |
`;

describe('normalize', () => {
  it('ignora maiuscole, accenti e apostrofi tipografici', () => {
    expect(normalize('Unità PERCHÉ d’attesa')).toBe("unita perche d'attesa");
    expect(normalize('  più   spazi\n')).toBe('piu spazi');
  });
  it('queryTerms scarta parole di un carattere e duplicati', () => {
    expect(queryTerms('a Unità, unita e TLB')).toEqual(['unita', 'tlb']);
  });
});

describe('ancore e sezioni', () => {
  it('anchorsOf ignora i blocchi di codice', () => {
    expect(anchorsOf(DOC)).toEqual(['unita', 'attesa']);
  });
  it('titleOf restituisce il titolo di livello 1', () => {
    expect(titleOf(DOC)).toBe('Lez. 9.9 — Prova');
  });
  it('splitSections divide per intestazioni con ancora', () => {
    const s = splitSections('9-9', DOC);
    expect(s.map((x) => [x.anchor, x.level])).toEqual([
      ['', 1],
      ['unita', 2],
      ['attesa', 3],
    ]);
    expect(s[0]!.text).toContain('Introduzione con grassetto.');
    expect(s[1]!.text).toContain('int x = 0;');
    expect(s[2]!.title).toBe("Perché l'attesa");
    expect(s[2]!.text).toContain('Vedi la guida.');
    expect(s[2]!.text).toContain('min_gran');
  });
  it('stripMarkdown rimuove la sintassi', () => {
    expect(stripMarkdown('**a** `b` [c](#/x) 2<sup>3</sup> t<sub>c</sub>')).toBe('a b c 2^3 t_c');
  });
  it('tiene il testo delle risposte nascoste ma non i comandi per aprirle', () => {
    const md = '<details>\n<summary>Mostra risposta</summary>\n\nUna miss.\n\n</details>';
    expect(stripMarkdown(md)).toBe('Una miss.');
  });
});

describe('searchSections', () => {
  const sections = splitSections('9-9', DOC);
  it('trova termini con e senza accenti', () => {
    for (const q of ['unita', 'UNITÀ', 'unità']) {
      const hits = searchSections(sections, q);
      expect(hits[0]?.anchor).toBe('unita');
    }
    expect(searchSections(sections, 'perche')[0]?.anchor).toBe('attesa');
    expect(searchSections(sections, "d'attesa")[0]?.anchor).toBe('attesa');
  });
  it('richiede tutte le parole e restituisce un estratto con la corrispondenza originale', () => {
    const hits = searchSections(sections, 'binarie potenze');
    expect(hits).toHaveLength(1);
    expect(hits[0]!.snippet[1]).toBe('binarie');
    expect(searchSections(sections, 'binarie inesistente')).toEqual([]);
  });
  it('privilegia il titolo e ignora ricerche vuote', () => {
    expect(searchSections(sections, ' ')).toEqual([]);
    const hits = searchSections(sections, 'attesa');
    expect(hits[0]!.anchor).toBe('attesa');
  });
});
