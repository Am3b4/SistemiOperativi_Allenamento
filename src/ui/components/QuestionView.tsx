import type { Question } from '../../engine/question';
import { Md } from './Md';

export const LETTERS = ['A', 'B', 'C', 'D', 'E'] as const;

/** Opzione scelta da tastiera: `1`–`5` o `A`–`E` (minuscole), -1 per gli altri tasti. */
export function optionOfKey(key: string): number {
  const k = key.toUpperCase();
  const i = LETTERS.findIndex((l) => l === k);
  return i >= 0 ? i : LETTERS.findIndex((_, n) => String(n + 1) === k);
}

/**
 * Quesito a scelta multipla con 5 opzioni (radio nativi: frecce per spostarsi).
 * Con `checked` mostra corretta/errata (testo + colore, non solo colore) e le note per opzione.
 */
export function QuestionView(props: {
  q: Question;
  selected: number | null;
  onSelect: (i: number) => void;
  checked: boolean;
  headingId?: string;
  number?: number;
}) {
  const { q, selected, checked } = props;
  const name = `opt-${q.id}`;
  return (
    <div class="question">
      <h2 id={props.headingId} class="q-stem-title" tabIndex={-1}>
        {props.number !== undefined ? `Domanda ${props.number}` : 'Domanda'}
      </h2>
      <Md src={q.stem} class="q-stem" />
      <fieldset class="options">
        <legend class="visually-hidden">Scegli una risposta</legend>
        {q.options.map((opt, i) => {
          const isCorrect = i === q.correct;
          const isSel = i === selected;
          const state = checked ? (isCorrect ? ' ok' : isSel ? ' ko' : '') : '';
          const note = checked ? q.notes[i] : undefined;
          return (
            <label key={`${q.id}-${i}`} class={`option${isSel ? ' selected' : ''}${state}`}>
              <input
                type="radio"
                name={name}
                checked={isSel}
                disabled={checked}
                onChange={() => props.onSelect(i)}
              />
              <span class="opt-letter" aria-hidden="true">
                {LETTERS[i]}
              </span>
              <span class="opt-body">
                <span class="visually-hidden">{`Opzione ${LETTERS[i]}: `}</span>
                <Md src={opt} inline />
                {checked && isCorrect && <strong class="opt-mark"> ✓ Corretta</strong>}
                {checked && isSel && !isCorrect && (
                  <strong class="opt-mark"> ✗ La tua risposta</strong>
                )}
                {note && <Md src={note} inline class="opt-note" />}
              </span>
            </label>
          );
        })}
      </fieldset>
    </div>
  );
}
