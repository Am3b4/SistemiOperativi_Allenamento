import { FORMULARIO_DOC } from '../../../content/theory';
import { TheoryDrawer } from './TheoryDrawer';

const TARGET = { doc: FORMULARIO_DOC, anchor: '' };

/** Formulario (PRD §7) nel pannello laterale. Non disponibile durante la Simulazione. */
export function FormulaDialog(props: { open: boolean; onClose: () => void }) {
  return (
    <TheoryDrawer open={props.open} target={TARGET} onClose={props.onClose} label="Formulario" />
  );
}
