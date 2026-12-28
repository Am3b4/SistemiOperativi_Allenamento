// UAC-11 (ogni theoryRef punta a scheda e ancora esistenti), UAC-19 (schede con ancore stabili) e
// UAC-20 (una guida per ogni famiglia di generatori, con sezione per tipologia).

import { describe, expect, it } from 'vitest';
import { BANK_LESSONS, loadBanks } from '../bank';
import { KINDS } from '../kinds';
import { GENERATORS } from '../../src/generators';
import { anchorsOf, splitSections, titleOf } from '../../src/engine/textsearch';
import {
  FORMULARIO_DOC,
  GUIDES,
  KIND_THEORY,
  SCHEDE,
  guideDocId,
  guideOfKind,
  hasDoc,
  kindAnchor,
  parseRef,
  targetOfRoute,
  theoryRefOf,
} from '.';

const DOCS = import.meta.glob<string>('./*.md', { query: '?raw', import: 'default', eager: true });
const md = (doc: string): string => DOCS[`./${doc}.md`] ?? '';

function expectRef(ref: string | undefined, what: string) {
  expect(ref, `${what}: theoryRef mancante`).toBeTruthy();
  const { doc, anchor } = parseRef(ref!);
  expect(
    SCHEDE.some((s) => s.id === doc),
    `${what}: scheda «${doc}» inesistente`,
  ).toBe(true);
  expect(anchorsOf(md(doc)), `${what}: ancora «${anchor}» assente in ${doc}.md`).toContain(anchor);
}

describe('schede di teoria (UAC-19)', () => {
  it('esiste una scheda per ogni lezione disponibile', () => {
    for (const s of SCHEDE) expect(hasDoc(s.id), `${s.id}.md`).toBe(true);
    expect(SCHEDE).toHaveLength(BANK_LESSONS.length);
  });

  it.each(SCHEDE.map((s) => [s.id, s] as const))(
    'scheda %s: titolo, riferimento e ancore uniche',
    (id, s) => {
      const text = md(id);
      expect(titleOf(text)).toBe(`Lez. ${s.lesson} — ${s.title}`);
      expect(text).toContain(`Rif.: Lez. ${s.lesson}`);
      const anchors = anchorsOf(text);
      expect(anchors.length).toBeGreaterThanOrEqual(4);
      expect(new Set(anchors).size, `ancore duplicate in ${id}.md`).toBe(anchors.length);
      expect(anchors).toContain('errori-tipici');
      expect(splitSections(id, text).length).toBe(anchors.length + 1);
    },
  );

  it('il formulario esiste', () => {
    expect(hasDoc(FORMULARIO_DOC)).toBe(true);
  });
});

describe('theoryRef (UAC-11)', () => {
  it('ogni quesito della banca punta a scheda e ancora esistenti', async () => {
    const bank = await loadBanks();
    expect(bank.length).toBeGreaterThan(600);
    for (const item of bank) expectRef(item.theoryRef, item.id);
  });

  it('ogni tipologia generata ha una teoria di default valida', () => {
    for (const kind of Object.keys(GENERATORS)) expectRef(KIND_THEORY[kind], kind);
  });

  it('theoryRefOf preferisce il riferimento del quesito', () => {
    expect(theoryRefOf({ kind: 'sched.rr', theoryRef: '2-2#x' })).toBe('2-2#x');
    expect(theoryRefOf({ kind: 'sched.rr' })).toBe(KIND_THEORY['sched.rr']);
  });

  it('le teorie di default puntano a una scheda della stessa lezione', () => {
    for (const [kind, ref] of Object.entries(KIND_THEORY)) {
      const k = KINDS.find((x) => x.id === kind);
      expect(k, kind).toBeDefined();
      expect(parseRef(ref).doc).toBe(k!.lesson.replace('.', '-'));
    }
  });
});

describe('guide «da zero» (UAC-20)', () => {
  it('ogni tipologia con generatore ha una guida con la sua sezione', () => {
    const generated = KINDS.filter((k) => k.mode === 'generatore').map((k) => k.id);
    expect(Object.keys(GENERATORS).sort()).toEqual([...generated].sort());
    for (const kind of generated) {
      const g = guideOfKind(kind);
      expect(g, `${kind}: nessuna guida`).toBeDefined();
      expect(anchorsOf(md(guideDocId(g!.guide.id))), `${kind}: sezione mancante`).toContain(
        kindAnchor(kind),
      );
    }
  });

  it.each(GUIDES.map((g) => [g.id] as const))('guida %s: titolo e sezione «quando»', (id) => {
    const text = md(guideDocId(id));
    expect(titleOf(text).startsWith('Guida: ')).toBe(true);
    const anchors = anchorsOf(text);
    expect(anchors).toContain('quando');
    expect(new Set(anchors).size).toBe(anchors.length);
  });

  it('nessuna tipologia compare in due guide', () => {
    const all = GUIDES.flatMap((g) => g.kinds);
    expect(new Set(all).size).toBe(all.length);
  });
});

describe('link interni', () => {
  it('i link #/teoria e #/guide di schede e guide puntano a documenti e ancore esistenti', () => {
    const re = /\]\(#\/(teoria|guide)\/([^)/\s]+)(?:\/([^)\s]+))?\)/g;
    for (const [path, text] of Object.entries(DOCS)) {
      for (const m of text.matchAll(re)) {
        const doc = m[1] === 'guide' ? guideDocId(m[2]!) : m[2]!;
        expect(hasDoc(doc), `${path}: link a ${m[0]}`).toBe(true);
        // Il formulario si apre dal menu e non ha una pagina #/teoria.
        expect(doc, `${path}: link a ${m[0]}`).not.toBe(FORMULARIO_DOC);
        if (m[3]) expect(anchorsOf(md(doc)), `${path}: link a ${m[0]}`).toContain(m[3]);
      }
    }
  });

  it('targetOfRoute risolve schede, guide e alias #/guide/<tipologia>', () => {
    expect(targetOfRoute('teoria', '2-2', 'rr')).toEqual({ doc: '2-2', anchor: 'rr' });
    expect(targetOfRoute('guide', 'scheduling', 'sched-rr')).toEqual({
      doc: 'guida.scheduling',
      anchor: 'sched-rr',
    });
    expect(targetOfRoute('guide', 'sched.rr')).toEqual({
      doc: 'guida.scheduling',
      anchor: 'sched-rr',
    });
    expect(targetOfRoute('guide', 'sched.rr', 'quando')).toEqual({
      doc: 'guida.scheduling',
      anchor: 'quando',
    });
  });
});
