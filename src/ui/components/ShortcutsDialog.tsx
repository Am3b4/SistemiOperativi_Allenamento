import { useEffect, useRef } from 'preact/hooks';

const SHORTCUTS: { keys: string; desc: string }[] = [
  { keys: '?', desc: 'Apre o chiude la legenda delle scorciatoie' },
  { keys: 'Ctrl + Invio', desc: 'Invia / correggi la domanda attiva' },
  { keys: 'Alt + →', desc: 'Domanda successiva' },
  { keys: 'Alt + ←', desc: 'Domanda precedente' },
  { keys: 'Esc', desc: 'Chiude la finestra aperta' },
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
