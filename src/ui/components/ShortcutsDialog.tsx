import { useEffect, useRef } from 'preact/hooks';

const SHORTCUTS: { keys: string; desc: string }[] = [
  {
    keys: '1–4 / A–D',
    desc: 'Seleziona l’opzione di risposta (Allenamento, Ripasso, Sprint, Simulazione)',
  },
  {
    keys: 'Invio',
    desc: 'Correggi e poi passa alla domanda successiva (Allenamento, Ripasso, Sprint)',
  },
  {
    keys: 'Ctrl + Invio',
    desc: 'Correggi o passa alla successiva (Allenamento, Ripasso, Sprint)',
  },
  {
    keys: 'Alt + →',
    desc: 'Domanda successiva (Simulazione, o dopo la correzione in Allenamento/Ripasso/Sprint)',
  },
  { keys: 'Alt + ←', desc: 'Domanda precedente (Simulazione)' },
  { keys: 'Esc', desc: 'Chiude il pannello aperto' },
  { keys: '?', desc: 'Apre o chiude questa legenda' },
];

export function ShortcutsDialog(props: { open: boolean; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);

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
      aria-label="Scorciatoie da tastiera"
      onClose={props.onClose}
      onClick={(e) => {
        if (e.target === ref.current) props.onClose();
      }}
    >
      <div class="drawer-head">
        <strong>Scorciatoie da tastiera</strong>
        <span class="spacer" />
        <button type="button" class="btn" onClick={props.onClose}>
          Chiudi
        </button>
      </div>
      <div class="drawer-body">
        <table class="history">
          <thead>
            <tr>
              <th scope="col">Tasti</th>
              <th scope="col">Azione</th>
            </tr>
          </thead>
          <tbody>
            {SHORTCUTS.map((s) => (
              <tr key={s.keys}>
                <td>
                  <kbd>{s.keys}</kbd>
                </td>
                <td>{s.desc}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </dialog>
  );
}
