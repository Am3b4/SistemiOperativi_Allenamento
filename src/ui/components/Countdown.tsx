import { useState } from 'preact/hooks';
import { dayIndex } from '../../storage/review';
import { countdownText, daysUntil } from '../../storage/stats';
import { loadExamDate, saveExamDate } from '../prefs';
import { href } from '../router';

/** Conto alla rovescia verso la data d'appello (`so-appello`); `editable` mostra il campo data. */
export function Countdown(props: { editable?: boolean }) {
  const [date, setDate] = useState(loadExamDate);
  const days = date ? daysUntil(date, dayIndex(Date.now())) : null;
  const text = days === null ? null : countdownText(days);
  if (!props.editable) {
    return text ? (
      <p class="countdown">
        <strong>{text}</strong>{' '}
        <span class="muted small">
          ({new Date(`${date}T12:00:00`).toLocaleDateString('it-IT', { dateStyle: 'long' })})
        </span>
      </p>
    ) : (
      <p class="countdown muted small">
        Imposta la data dell’appello in <a href={href('statistiche')}>Statistiche</a> per vedere il
        conto alla rovescia.
      </p>
    );
  }
  return (
    <div class="countdown">
      <label class="inline-field">
        Data dell’appello{' '}
        <input
          type="date"
          value={date}
          onChange={(e) => {
            const v = e.currentTarget.value;
            setDate(v);
            saveExamDate(v);
          }}
        />
      </label>
      {date && (
        <button
          type="button"
          class="btn"
          onClick={() => {
            setDate('');
            saveExamDate('');
          }}
        >
          Rimuovi data
        </button>
      )}
      <p aria-live="polite">{text && <strong>{text}</strong>}</p>
    </div>
  );
}
