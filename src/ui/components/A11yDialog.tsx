import { useEffect, useRef } from 'preact/hooks';
import { useA11y, type FontScale } from '../a11y';

const FONT_OPTIONS: { value: FontScale; label: string }[] = [
  { value: 'md', label: 'Normale (100%)' },
  { value: 'lg', label: 'Grande (112%)' },
  { value: 'xl', label: 'Molto grande (125%)' },
];

export function A11yDialog(props: { open: boolean; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [prefs, setPrefs, resetPrefs] = useA11y();

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (props.open && !d.open) d.showModal();
    if (!props.open && d.open) d.close();
  }, [props.open]);

  return (
    <dialog
      ref={ref}
      class="drawer"
      aria-label="Preferenze di accessibilità"
      onClose={props.onClose}
      onClick={(e) => {
        if (e.target === ref.current) props.onClose();
      }}
    >
      <div class="drawer-head">
        <strong>Accessibilità</strong>
        <span class="spacer" />
        <button type="button" class="btn" onClick={props.onClose}>
          Chiudi
        </button>
      </div>
      <div class="drawer-body a11y-panel">
        <fieldset class="tabs-field">
          <legend>Dimensione testo</legend>
          {FONT_OPTIONS.map((opt) => (
            <label key={opt.value} class="pill">
              <input
                type="radio"
                name="a11y-font"
                value={opt.value}
                checked={prefs.fontScale === opt.value}
                onChange={() => setPrefs({ ...prefs, fontScale: opt.value })}
              />{' '}
              {opt.label}
            </label>
          ))}
        </fieldset>

        <fieldset>
          <legend>Contrasto e leggibilità</legend>
          <label class="check">
            <input
              type="checkbox"
              checked={prefs.highContrast}
              onChange={(e) => setPrefs({ ...prefs, highContrast: e.currentTarget.checked })}
            />
            <span>
              <strong>Alto contrasto (WCAG AAA ≥ 7:1)</strong> — bordi più netti e contrasto massimo
              nei temi chiaro, carta e scuro.
            </span>
          </label>
          <label class="check">
            <input
              type="checkbox"
              checked={prefs.dsaReading}
              onChange={(e) => setPrefs({ ...prefs, dsaReading: e.currentTarget.checked })}
            />
            <span>
              <strong>Lettura facilitata (DSA)</strong> — font Atkinson Hyperlegible, spaziatura tra
              lettere/parole e interlinea aumentate, righe più contenute.
            </span>
          </label>
          <label class="check">
            <input
              type="checkbox"
              checked={prefs.reducedMotion}
              onChange={(e) => setPrefs({ ...prefs, reducedMotion: e.currentTarget.checked })}
            />
            <span>
              <strong>Riduci animazioni</strong> — disattiva transizioni, effetti di apertura e
              micro-interazioni.
            </span>
          </label>
        </fieldset>

        <section class="a11y-preview" aria-label="Anteprima di lettura">
          <h3>Anteprima</h3>
          <p>
            Esempio di testo: <span class="badge">Esame</span> verifica la risposta prima di
            confermare.
          </p>
          <p class="muted small">
            I movimenti ridotti e il contrasto di sistema del browser/OS vengono sempre rispettati
            automaticamente.
          </p>
        </section>

        <p class="toolbar">
          <button type="button" class="btn" onClick={resetPrefs}>
            Ripristina predefiniti
          </button>
        </p>
      </div>
    </dialog>
  );
}
