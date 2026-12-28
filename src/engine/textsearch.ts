// Ricerca full-text sulle schede di teoria e sulle guide (Markdown). Puro: nessun DOM.
// La normalizzazione ignora maiuscole, accenti e apostrofi tipografici, così «unita» trova «unità».

export interface Section {
  /** Id del documento (es. '2-2', 'guida.scheduling'). */
  doc: string;
  /** Ancora della sezione ('' = introduzione prima della prima intestazione con ancora). */
  anchor: string;
  title: string;
  /** Livello dell'intestazione (1 per l'introduzione). */
  level: number;
  /** Testo della sezione senza sintassi Markdown. */
  text: string;
}

export interface SearchHit {
  doc: string;
  anchor: string;
  title: string;
  score: number;
  /** Estratto attorno alla prima occorrenza: [prima, corrispondenza, dopo]. */
  snippet: [string, string, string];
}

const ANCHOR_RE = /\s*\{#([a-z0-9-]+)\}\s*$/;
const HEADING_RE = /^(#{1,6})\s+(.*)$/;
const FENCE_RE = /^\s*(```|~~~)/;

/** Normalizza un singolo carattere (minuscolo, senza diacritici). Può restituire ''. */
function normChar(c: string): string {
  if (c === '’' || c === '‘' || c === '`') return "'";
  if (/\s/.test(c)) return ' ';
  return c.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

/** Minuscole, senza accenti, spazi compattati. */
export function normalize(s: string): string {
  let out = '';
  for (const c of s) out += normChar(c);
  return out.replace(/\s+/g, ' ').trim();
}

/** Normalizza tenendo per ogni carattere prodotto l'indice del carattere d'origine. */
function normalizeWithMap(s: string): { norm: string; map: number[] } {
  let norm = '';
  const map: number[] = [];
  let i = 0;
  for (const c of s) {
    const n = normChar(c);
    for (const ch of n) {
      norm += ch;
      map.push(i);
    }
    i += c.length;
  }
  return { norm, map };
}

/** Rimuove la sintassi Markdown più comune lasciando il testo leggibile. */
export function stripMarkdown(md: string): string {
  return md
    .replace(/^\s*(```|~~~).*$/gm, '')
    .replace(/<summary>[^<]*<\/summary>|<\/?details>/gi, '')
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/<sup>/gi, '^')
    .replace(/<sub>/gi, '_')
    .replace(/<\/?(?:sup|sub|kbd|br)\s*\/?>/gi, '')
    .replace(/^\s{0,3}#{1,6}\s+/gm, '')
    .replace(ANCHOR_RE, '')
    .replace(/^\s*[-*+]\s+/gm, '')
    .replace(/^\s*>\s?/gm, '')
    .replace(/^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)*\|?\s*$/gm, '')
    .replace(/\|/g, ' ')
    .replace(/(\*\*|__|\*|`)/g, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{2,}/g, '\n')
    .trim();
}

/** Ancore definite dalle intestazioni del documento (ignora i blocchi di codice). */
export function anchorsOf(md: string): string[] {
  const out: string[] = [];
  let inFence = false;
  for (const line of md.split(/\r?\n/)) {
    if (FENCE_RE.test(line)) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;
    const h = HEADING_RE.exec(line);
    if (!h) continue;
    const a = ANCHOR_RE.exec(h[2]!);
    if (a) out.push(a[1]!);
  }
  return out;
}

/** Titolo del documento: la prima intestazione di livello 1. */
export function titleOf(md: string): string {
  const m = /^#\s+(.+)$/m.exec(md);
  return m ? m[1]!.replace(ANCHOR_RE, '').trim() : '';
}

/** Divide il documento nelle sezioni introdotte da intestazioni con ancora. */
export function splitSections(doc: string, md: string): Section[] {
  const sections: Section[] = [];
  let cur = { anchor: '', title: titleOf(md), level: 1, lines: [] as string[] };
  let inFence = false;
  const flush = () => {
    const text = stripMarkdown(cur.lines.join('\n'));
    if (cur.anchor || text) {
      sections.push({ doc, anchor: cur.anchor, title: cur.title, level: cur.level, text });
    }
  };
  for (const line of md.split(/\r?\n/)) {
    if (FENCE_RE.test(line)) inFence = !inFence;
    const h = inFence ? null : HEADING_RE.exec(line);
    const a = h ? ANCHOR_RE.exec(h[2]!) : null;
    if (h && a) {
      flush();
      cur = {
        anchor: a[1]!,
        title: stripMarkdown(h[2]!.replace(ANCHOR_RE, '')),
        level: h[1]!.length,
        lines: [],
      };
    } else if (h && h[1]!.length === 1) {
      continue; // titolo del documento
    } else {
      cur.lines.push(line);
    }
  }
  flush();
  return sections;
}

/** Parole della ricerca (normalizzate, almeno 2 caratteri, senza duplicati). */
export function queryTerms(query: string): string[] {
  const terms = normalize(query)
    .split(/[\s,;:.!?()"«»]+/)
    .filter((t) => t.length >= 2);
  return [...new Set(terms)];
}

function countOccurrences(hay: string, needle: string): number {
  let n = 0;
  for (let i = hay.indexOf(needle); i >= 0; i = hay.indexOf(needle, i + needle.length)) n++;
  return n;
}

/**
 * Sezioni che contengono tutte le parole della ricerca (titolo o testo), ordinate per rilevanza:
 * peso maggiore alle parole nel titolo, poi al numero di occorrenze.
 */
export function searchSections(sections: Section[], query: string, limit = 30): SearchHit[] {
  const terms = queryTerms(query);
  if (terms.length === 0) return [];
  const hits: SearchHit[] = [];
  sections.forEach((s, order) => {
    const title = normalize(s.title);
    const { norm, map } = normalizeWithMap(s.text);
    let score = 0;
    for (const t of terms) {
      const inTitle = title.includes(t);
      const occ = countOccurrences(norm, t);
      if (!inTitle && occ === 0) return;
      score += (inTitle ? 10 : 0) + Math.min(occ, 10);
    }
    const first = terms
      .map((t) => ({ t, i: norm.indexOf(t) }))
      .filter((x) => x.i >= 0)
      .sort((a, b) => a.i - b.i)[0];
    let snippet: [string, string, string];
    if (first) {
      const start = map[first.i]!;
      const endNorm = first.i + first.t.length - 1;
      const end = (map[endNorm] ?? s.text.length - 1) + 1;
      const from = Math.max(0, start - 60);
      const to = Math.min(s.text.length, end + 100);
      snippet = [
        (from > 0 ? '…' : '') + s.text.slice(from, start).replace(/\s+/g, ' '),
        s.text.slice(start, end),
        s.text.slice(end, to).replace(/\s+/g, ' ') + (to < s.text.length ? '…' : ''),
      ];
    } else {
      snippet = ['', '', s.text.slice(0, 160).replace(/\s+/g, ' ')];
    }
    hits.push({
      doc: s.doc,
      anchor: s.anchor,
      title: s.title,
      score: score - order * 1e-6,
      snippet,
    });
  });
  return hits.sort((a, b) => b.score - a.score).slice(0, limit);
}
