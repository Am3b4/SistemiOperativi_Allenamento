import { useEffect, useState } from 'preact/hooks';
import { formatGrade } from '../../engine/scoring';
import { listAttempts } from '../../storage/attempts';
import { dayIndex, dayToDate, dueCards, listCards, nextDueDay } from '../../storage/review';
import { readiness, type Readiness } from '../../storage/stats';
import { loadPrefs } from '../prefs';
import { href } from '../router';
import { Countdown } from './Countdown';

interface Data {
  ready: Readiness | null;
  due: number;
  cards: number;
  nextDay: number | null;
}

/** Riepilogo della Home: countdown, prontezza e ripassi in scadenza (chunk caricato on demand). */
export function HomeSummary() {
  const [data, setData] = useState<Data | null>(null);
  const threshold = loadPrefs().threshold;

  useEffect(() => {
    let alive = true;
    const today = dayIndex(Date.now());
    Promise.all([listAttempts(), listCards()])
      .then(([attempts, cards]) => {
        if (!alive) return;
        setData({
          ready: readiness(attempts, threshold),
          due: dueCards(cards, today).length,
          cards: cards.length,
          nextDay: nextDueDay(cards, today),
        });
      })
      .catch(() => alive && setData({ ready: null, due: 0, cards: 0, nextDay: null }));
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
