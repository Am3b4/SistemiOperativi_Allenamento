import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { loadDoc } from '../../../content/theory';
import { splitSections, titleOf } from '../../engine/textsearch';
import { parseHash } from '../router';
import { Md } from './Md';

export type DocLink = { route: 'teoria' | 'guide'; id: string; anchor: string };

/** Link interno a una scheda o guida (`#/teoria/…`, `#/guide/…`), altrimenti null. */
export function docLinkOf(hrefAttr: string): DocLink | null {
  if (!/^#\/(teoria|guide)\/./.test(hrefAttr)) return null;
  const loc = parseHash(hrefAttr);
  if ((loc.route !== 'teoria' && loc.route !== 'guide') || !loc.params[0]) return null;
  return { route: loc.route, id: loc.params[0], anchor: loc.params[1] ?? '' };
}

/** Porta in vista (e mette a fuoco) l'intestazione con id `anchor` dentro `root`. */
export function focusAnchor(root: HTMLElement | null, anchor: string) {
  if (!root) return;
  // setTimeout (non requestAnimationFrame): funziona anche con la pagina in background.
  setTimeout(() => {
    const el = anchor ? root.querySelector<HTMLElement>(`[id="${CSS.escape(anchor)}"]`) : null;
    if (el) {
      el.scrollIntoView({ block: 'start' });
      el.focus({ preventScroll: true });
    } else {
      root.scrollTop = 0;
    }
  }, 0);
}

/**
 * Documento Markdown di teoria (scheda, guida o formulario) caricato in modo lazy.
 * Con `onNavigate` i link interni a schede/guide non cambiano pagina ma vengono passati al chiamante.
 */
export function DocView(props: {
  doc: string;
  anchor?: string;
  /** Indice delle sezioni `##` con link costruiti da `tocHref`. */
  tocHref?: (anchor: string) => string;
  onNavigate?: (link: DocLink) => void;
  onLoaded?: (title: string) => void;
  /** Elemento da scorrere fino all'ancora (default: il contenitore del documento). */
  scrollRoot?: () => HTMLElement | null;
  /** Mostra il titolo del documento come `<h1>` (default sì; nel pannello laterale no). */
  showTitle?: boolean;
}) {
  const [md, setMd] = useState<string | null | undefined>(undefined);
  const ref = useRef<HTMLDivElement>(null);
  const { doc, anchor = '' } = props;

  useEffect(() => {
    let alive = true;
    setMd(undefined);
    loadDoc(doc)
      .then((text) => {
        if (!alive) return;
        setMd(text);
        if (text !== null) props.onLoaded?.(titleOf(text));
      })
      .catch(() => alive && setMd(null));
    return () => {
      alive = false;
    };
  }, [doc]);

  useEffect(() => {
    if (typeof md !== 'string') return;
    if (anchor) focusAnchor(ref.current, anchor);
    else if (props.scrollRoot) focusAnchor(props.scrollRoot(), '');
  }, [md, anchor]);

  const body = useMemo(
    () => (typeof md === 'string' ? md.replace(/^#\s+.+(?:\r?\n|$)/m, '') : ''),
    [md],
  );

  const toc = useMemo(
    () =>
      typeof md === 'string' && props.tocHref
        ? splitSections(doc, md).filter((s) => s.level === 2 && s.anchor)
        : [],
    [md, doc, !!props.tocHref],
  );

  if (md === undefined) return <p class="muted">Caricamento…</p>;
  if (md === null)
    return (
      <p class="notice" role="alert">
        Documento non trovato.
      </p>
    );

  const onClick = (e: MouseEvent) => {
    if (!props.onNavigate) return;
    const a = (e.target as HTMLElement | null)?.closest('a');
    const link = a ? docLinkOf(a.getAttribute('href') ?? '') : null;
    if (!link) return;
    e.preventDefault();
    props.onNavigate(link);
  };

  return (
    <div ref={ref} class="doc" onClick={onClick}>
      {props.showTitle !== false && <h1>{titleOf(md)}</h1>}
      {toc.length > 1 && props.tocHref && (
        <nav class="doc-toc" aria-label="Indice del documento">
          <ul>
            {toc.map((s) => (
              <li key={s.anchor}>
                <a href={props.tocHref!(s.anchor)}>{s.title}</a>
              </li>
            ))}
          </ul>
        </nav>
      )}
      <Md src={body} />
    </div>
  );
}
