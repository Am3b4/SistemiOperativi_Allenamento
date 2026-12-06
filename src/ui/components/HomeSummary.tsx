import { useEffect, useState } from 'preact/hooks';
import { isExamSession, isSubmitted } from '../../engine/exam';
import { formatGrade } from '../../engine/scoring';
import { listAttempts } from '../../storage/attempts';
import { getStore } from '../../storage/kv';
import { dayIndex, dayToDate, dueCards, listCards, nextDueDay } from '../../storage/review';
import { backupDue, readiness, type Readiness } from '../../storage/stats';
import { loadLastExport, loadPrefs } from '../prefs';
import { href } from '../router';
import { Countdown } from './Countdown';

interface Data {
  ready: Readiness | null;
  due: number;
  cards: number;
  nextDay: number | null;
  inProgress: boolean;
  backupReminder: boolean;
}

/** Riepilogo della Home: countdown, prontezza e ripassi in scadenza (chunk caricato on demand). */
export function HomeSummary() {
  const [data, setData] = useState<Data | null>(null);
  const threshold = loadPrefs().threshold;

  useEffect(() => {
    let alive = true;
    const today = dayIndex(Date.now());
    Promise.all([listAttempts(), listCards(), getStore().then((s) => s.get('exams', 'current'))])
      .then(([attempts, cards, currentExam]) => {
        if (!alive) return;
        const inProgress = isExamSession(currentExam) && !isSubmitted(currentExam);
        setData({
          ready: readiness(attempts, threshold),
          due: dueCards(cards, today).length,
          cards: cards.length,
          nextDay: nextDueDay(cards, today),
          inProgress,
          backupReminder: backupDue(attempts.length, loadLastExport()),
        });
      })
      .catch(
        () =>
          alive &&
          setData({
            ready: null,
            due: 0,
            cards: 0,
            nextDay: null,
            inProgress: false,
            backupReminder: false,
          }),
      );
    return () => {
      alive = false;
    };
  }, []);

  return (
    <section class="home-summary" aria-labelledby="home-summary-h">
      <h2 id="home-summary-h" class="visually-hidden">
        Il tuo andamento
      </h2>
      <Countdown />
      {data?.inProgress && (
        <p class="notice" role="status">
          <a href={href('simulazione')}>
            <strong>Hai una simulazione in corso.</strong> Il tempo continua a scorrere: riprendila
            →
          </a>
        </p>
      )}
      {data?.backupReminder && (
        <p class="notice" role="status">
          I dati sono salvati solo in questo browser:{' '}
          <a href={href('statistiche')}>esporta un backup</a> (l’ultimo ha più di 14 giorni o non
          c’è).
        </p>
      )}
      {data && (
        <ul class="stat-tiles">
          <li
            class={`stat-tile${data.ready ? (data.ready.score >= threshold ? ' ok' : ' ko') : ''}`}
          >
            <span class="stat-label">Prontezza (S stimato / soglia {threshold})</span>
            {data.ready ? (
              <>
                <strong class="stat-value">
                  {data.ready.score.toFixed(1)} / {threshold}
                </strong>
                <span class="small">
                  Voto stimato {formatGrade(data.ready.grade)} ·{' '}
                  <a href={href('statistiche')}>dettagli</a>
                </span>
              </>
            ) : (
              <span class="small">
                Nessun dato: rispondi a qualche domanda in{' '}
                <a href={href('allenamento')}>Allenamento</a>.
              </span>
            )}
          </li>
          <li class="stat-tile">
            <span class="stat-label">Ripasso spaziato</span>
            {data.due > 0 ? (
              <>
                <strong class="stat-value">{data.due} da ripassare oggi</strong>
                <a class="small" href={href('ripasso')}>
                  Inizia il ripasso
                </a>
              </>
            ) : (
              <span class="small">
                {data.cards === 0
                  ? 'Nessuna carta: gli errori tornano qui il giorno dopo.'
                  : `Niente per oggi. Prossimo: ${
                      data.nextDay === null
                        ? '—'
                        : dayToDate(data.nextDay).toLocaleDateString('it-IT', {
                            weekday: 'long',
                            day: 'numeric',
                            month: 'long',
                          })
                    }.`}
              </span>
            )}
          </li>
        </ul>
      )}
    </section>
  );
}
