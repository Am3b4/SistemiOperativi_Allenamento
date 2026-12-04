import { useEffect, useMemo, useState } from 'preact/hooks';
import { GUIDES, SCHEDE, SEARCHABLE_DOCS, loadDoc } from '../../../content/theory';
import { searchSections, splitSections, type Section } from '../../engine/textsearch';
import { href } from '../router';

let indexPromise: Promise<Section[]> | null = null;
/** Ultima ricerca: resta quando si apre un risultato e si torna indietro. */
let lastQuery = '';

function loadIndex(): Promise<Section[]> {
  indexPromise ??= Promise.all(
    SEARCHABLE_DOCS.map(async (doc) => {
      const md = await loadDoc(doc);
      return md ? splitSections(doc, md) : [];
    }),
  )
    .then((all) => all.flat())
    .catch((e: unknown) => {
      indexPromise = null;
      throw e;
    });
  return indexPromise;
}

function docLabel(doc: string): string {
  if (doc.startsWith('guida.')) {
    const g = GUIDES.find((x) => `guida.${x.id}` === doc);
    return `Guida: ${g?.title ?? doc}`;
  }
  const s = SCHEDE.find((x) => x.id === doc);
  return s ? `Lez. ${s.lesson} — ${s.title}` : doc;
}

function docHref(doc: string, anchor: string): string {
  const parts = anchor ? [anchor] : [];
  return doc.startsWith('guida.')
    ? href('guide', doc.slice('guida.'.length), ...parts)
    : href('teoria', doc, ...parts);
}

/** Ricerca full-text (senza accenti né maiuscole) su schede di teoria e guide. */
export function DocSearch() {
  const [query, setQuery] = useState(lastQuery);
  const [index, setIndex] = useState<Section[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    lastQuery = query;
    if (!query.trim() || index) return;
    let alive = true;
    loadIndex()
      .then((s) => alive && setIndex(s))
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [query, index]);

  const hits = useMemo(
    () => (index && query.trim() ? searchSections(index, query, 40) : []),
    [index, query],
  );
  const searching = query.trim().length > 0;

  return (
    <div class="doc-search" role="search">
      <label for="doc-search-input">Cerca nella teoria e nelle guide</label>
      <input
        id="doc-search-input"
        type="search"
        value={query}
        placeholder="es. thrashing, unità, journaling"
        autoComplete="off"
        spellcheck={false}
        onInput={(e) => setQuery((e.target as HTMLInputElement).value)}
      />
      <p class="visually-hidden" role="status" aria-live="polite" aria-atomic="true">
        {searching && index ? `${hits.length} risultati` : ''}
      </p>
      {failed && (
        <p class="notice" role="alert">
          Impossibile caricare l’indice di ricerca.
        </p>
      )}
      {searching && !index && !failed && <p class="muted">Preparo l’indice…</p>}
      {searching && index && hits.length === 0 && (
        <p class="muted">Nessun risultato: prova con meno parole o un sinonimo.</p>
      )}
      {hits.length > 0 && (
        <ol class="search-hits">
          {hits.map((h) => (
            <li key={`${h.doc}#${h.anchor}`}>
              <a href={docHref(h.doc, h.anchor)}>
                <strong>{h.anchor ? h.title : docLabel(h.doc)}</strong>
              </a>
              <span class="muted small"> · {docLabel(h.doc)}</span>
              <p class="small">
                {h.snippet[0]}
                <mark>{h.snippet[1]}</mark>
                {h.snippet[2]}
              </p>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
