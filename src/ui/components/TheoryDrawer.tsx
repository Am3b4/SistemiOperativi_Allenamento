import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { parseRef, targetOfRoute } from '../../../content/theory';
import { href } from '../router';
import { DocView, type DocLink } from './DocView';

let nextDrawerId = 0;

export interface DrawerTarget {
  /** Documento: id scheda ('2-2'), guida ('guida.scheduling') o 'formulario'. */
  doc: string;
  anchor: string;
}

/** 'scheda#ancora' → destinazione del pannello. */
export const targetOfRef = (ref: string): DrawerTarget => parseRef(ref);

function pageHref(t: DrawerTarget): string | null {
  const a = t.anchor ? [t.anchor] : [];
  if (t.doc.startsWith('guida.')) return href('guide', t.doc.slice('guida.'.length), ...a);
  if (t.doc === 'formulario') return null;
  return href('teoria', t.doc, ...a);
}

/**
 * Pannello laterale (`<dialog>` modale, `Esc` chiude) con una scheda di teoria, una guida o il
 * formulario. I link interni a schede e guide si aprono nello stesso pannello, senza lasciare la
 * pagina corrente (es. l'allenamento in corso).
 */
export function TheoryDrawer(props: {
  open: boolean;
  target: DrawerTarget | null;
  onClose: () => void;
  /** Etichetta se il titolo del documento non è ancora caricato. */
  label?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useMemo(() => `theory-drawer-title-${++nextDrawerId}`, []);
  const [cur, setCur] = useState<DrawerTarget | null>(props.target);
  const [history, setHistory] = useState<DrawerTarget[]>([]);
  const [title, setTitle] = useState('');

  useEffect(() => {
    if (props.open) {
      setCur(props.target);
      setHistory([]);
    }
  }, [props.open, props.target?.doc, props.target?.anchor]);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (props.open && !d.open) d.showModal();
    if (!props.open && d.open) d.close();
  }, [props.open]);

  const navigate = (link: DocLink) => {
    if (cur) setHistory((h) => [...h, cur]);
    setCur(targetOfRoute(link.route, link.id, link.anchor));
  };
  const back = () => {
    const prev = history[history.length - 1];
    if (!prev) return;
    setHistory((h) => h.slice(0, -1));
    setCur(prev);
  };

  const page = cur ? pageHref(cur) : null;
  return (
    <dialog
      ref={ref}
      class="drawer"
      aria-labelledby={titleId}
      onClose={props.onClose}
      onClick={(e) => {
        if (e.target === ref.current) props.onClose();
      }}
    >
      <div class="drawer-head">
        <strong id={titleId}>{title || props.label || 'Teoria'}</strong>
        <span class="spacer" />
        {history.length > 0 && (
          <button type="button" class="btn" onClick={back}>
            Indietro
          </button>
        )}
        <button type="button" class="btn" onClick={props.onClose}>
          Chiudi
        </button>
      </div>
      <div class="drawer-body">
        {props.open && cur && (
          <DocView
            key={cur.doc}
            doc={cur.doc}
            anchor={cur.anchor}
            showTitle={false}
            onNavigate={navigate}
            onLoaded={setTitle}
            scrollRoot={() => ref.current}
          />
        )}
        {page && (
          <p class="small drawer-foot">
            <a href={page} onClick={props.onClose}>
              Apri nella pagina completa
            </a>
          </p>
        )}
      </div>
    </dialog>
  );
}
