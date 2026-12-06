import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { kindById } from '../../../content/kinds';
import { AREAS, LESSONS } from '../../../content/topics';
import { formatGrade } from '../../engine/scoring';
import { listAttempts, type Attempt } from '../../storage/attempts';
import {
  backupFileName,
  exportBackup,
  parseBackup,
  restoreBackup,
  summarizeBackup,
  type Backup,
} from '../../storage/backup';
import { getStore } from '../../storage/kv';
import { dayIndex, dayToDate } from '../../storage/review';
import {
  backupDue,
  clearAllProgress,
  clearReviewCards,
  clearStudyStats,
  deleteExamRecord,
  heatLevel,
  heatmap,
  listExamHistory,
  readiness,
  recentExamAverage,
  statsBy,
  streak,
  weakestKinds,
  type ExamRecord,
  type HeatCell,
} from '../../storage/stats';
import { Countdown } from '../components/Countdown';
import { loadLastExport, loadPrefs, saveLastExport } from '../prefs';
import { href } from '../router';
import { showToast } from '../toast';

const pct = (x: number) => `${Math.round(x * 100)}%`;
const secs = (ms: number) => `${(ms / 1000).toFixed(1)} s`;
const lessonTitle = (id: string) => LESSONS.find((l) => l.id === id)?.title ?? '';
const areaLabel = (id: string) => AREAS.find((a) => a.id === id)?.label ?? id;
const dateLabel = (day: number) =>
  dayToDate(day).toLocaleDateString('it-IT', { day: 'numeric', month: 'short', year: 'numeric' });
const lessonOrder = (id: string) => {
  const i = LESSONS.findIndex((l) => l.id === id);
  return i < 0 ? 999 : i;
};

function trainHref(kind: string): string {
  const k = kindById(kind);
  return k ? href('allenamento', k.lesson, k.id) : href('allenamento');
}

export function Stats() {
  const [attempts, setAttempts] = useState<Attempt[] | null>(null);
  const [history, setHistory] = useState<ExamRecord[]>([]);
  const [confirmExamKey, setConfirmExamKey] = useState<string | null>(null);
  const [resetTick, setResetTick] = useState(0);
  const [exportTick, setExportTick] = useState(0);
  const threshold = loadPrefs().threshold;

  const reload = () => {
    listAttempts()
      .then(setAttempts)
      .catch(() => setAttempts([]));
    listExamHistory()
      .then(setHistory)
      .catch(() => setHistory([]));
  };
  useEffect(reload, []);

  const today = dayIndex(Date.now());
  const data = useMemo(() => {
    if (!attempts) return null;
    return {
      ready: readiness(attempts, threshold),
      byLesson: [...statsBy(attempts, (a) => a.lesson)].sort(
        ([a], [b]) => lessonOrder(a) - lessonOrder(b),
      ),
      byKind: [...statsBy(attempts, (a) => a.kind)].sort(
        ([ka, a], [kb, b]) =>
          a.accuracy - b.accuracy || b.attempts - a.attempts || (ka < kb ? -1 : 1),
      ),
      weak: weakestKinds(attempts),
      cells: heatmap(attempts, today),
    };
  }, [attempts, threshold, today]);

  const examAvg = recentExamAverage(history);
  void exportTick;
  const showBackupDue = attempts !== null && backupDue(attempts.length, loadLastExport());

  return (
    <section class="stats">
      <h1>Statistiche</h1>
      <Countdown key={resetTick} editable />
      {showBackupDue && (
        <p class="notice" role="status">
          I tuoi dati sono solo in questo browser e non fai un backup da più di 14 giorni (o mai):{' '}
          <button
            type="button"
            class="linklike"
            onClick={() => document.getElementById('backup-h')?.scrollIntoView()}
          >
            vai al backup
          </button>
          .
        </p>
      )}

      {!data ? (
        <p class="muted">Caricamento…</p>
      ) : (
        <>
          <h2>Prontezza d’esame</h2>
          {data.ready ? (
            <>
              <ul class="stat-tiles">
                <li class="stat-tile">
                  <span class="stat-label">S stimato (su 96)</span>
                  <strong class="stat-value">{data.ready.score.toFixed(1)}</strong>
                </li>
                <li class="stat-tile">
                  <span class="stat-label">Soglia T</span>
                  <strong class="stat-value">{threshold}</strong>
                </li>
                <li class={`stat-tile ${data.ready.score >= threshold ? 'ok' : 'ko'}`}>
                  <span class="stat-label">Voto stimato</span>
                  <strong class="stat-value">{formatGrade(data.ready.grade)}</strong>
                </li>
                {examAvg !== null && (
                  <li class="stat-tile">
                    <span class="stat-label">
                      Media ultime {Math.min(3, history.length)} simulazioni
                    </span>
                    <strong class="stat-value">{examAvg.toFixed(1)}</strong>
                  </li>
                )}
              </ul>
              <p>
                {data.ready.score >= threshold
                  ? `Con il rendimento recente supereresti la soglia di ${(data.ready.score - threshold).toFixed(1)} punti.`
                  : `Ti mancano circa ${(threshold - data.ready.score).toFixed(1)} punti per la soglia.`}{' '}
                {data.ready.covered < data.ready.areas.length && (
                  <span class="muted">
                    Stima parziale: {data.ready.covered} aree su {data.ready.areas.length} hanno
                    almeno 5 risposte; le altre usano la tua media generale.
                  </span>
                )}
              </p>
              <div class="table-wrap">
                <table class="data-table">
                  <caption>Stima per area (ultime 40 risposte di ciascuna)</caption>
                  <thead>
                    <tr>
                      <th scope="col">Area</th>
                      <th scope="col">Domande in prova</th>
                      <th scope="col">Risposte</th>
                      <th scope="col">Punti medi per domanda</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.ready.areas.map((a) => (
                      <tr key={a.area}>
                        <th scope="row">{areaLabel(a.area)}</th>
                        <td>{a.quota}</td>
                        <td>{a.attempts}</td>
                        <td>{a.perQuestion === null ? '—' : a.perQuestion.toFixed(2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p class="hint">
                S stimato = Σ (domande dell’area × punti medi per domanda), con +2 / 0 / −1. Il voto
                usa la soglia T impostata in Simulazione.
              </p>
            </>
          ) : (
            <p class="notice">
              Ancora nessuna risposta registrata. Inizia dall’
              <a href={href('allenamento')}>Allenamento</a> o da uno{' '}
              <a href={href('allenamento', 'sprint')}>Sprint</a>.
            </p>
          )}

          <h2>Attività</h2>
          <Heatmap cells={data.cells} />

          {data.weak.length > 0 && (
            <>
              <h2>Punti deboli</h2>
              <ul class="weak-list">
                {data.weak.map((w) => (
                  <li key={w.kind}>
                    <a href={trainHref(w.kind)}>{kindById(w.kind)?.label ?? w.kind}</a>{' '}
                    <span class="muted small">
                      {pct(w.stats.accuracy)} su {w.stats.attempts} risposte
                    </span>
                  </li>
                ))}
              </ul>
              <p>
                <a class="btn primary" href={href('allenamento', 'sprint')}>
                  Sprint sui punti deboli
                </a>
              </p>
            </>
          )}

          {data.byLesson.length > 0 && (
            <div class="table-wrap">
              <table class="data-table">
                <caption>Per lezione</caption>
                <thead>
                  <tr>
                    <th scope="col">Lezione</th>
                    <th scope="col">Risposte</th>
                    <th scope="col">Corrette</th>
                    <th scope="col">Accuratezza</th>
                    <th scope="col">Tempo medio</th>
                  </tr>
                </thead>
                <tbody>
                  {data.byLesson.map(([id, s]) => (
                    <tr key={id}>
                      <th scope="row">
                        {id} <span class="muted small">{lessonTitle(id)}</span>
                      </th>
                      <td>{s.attempts}</td>
                      <td>{s.correct}</td>
                      <td>{pct(s.accuracy)}</td>
                      <td>{secs(s.avgMs)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {data.byKind.length > 0 && (
            <div class="table-wrap">
              <table class="data-table">
                <caption>Per tipologia (dalla più debole)</caption>
                <thead>
                  <tr>
                    <th scope="col">Tipologia</th>
                    <th scope="col">Lez.</th>
                    <th scope="col">Risposte</th>
                    <th scope="col">Accuratezza</th>
                    <th scope="col">Tempo medio</th>
                  </tr>
                </thead>
                <tbody>
                  {data.byKind.map(([kind, s]) => (
                    <tr key={kind}>
                      <th scope="row">
                        <a href={trainHref(kind)}>{kindById(kind)?.label ?? kind}</a>
                      </th>
                      <td>{kindById(kind)?.lesson ?? '—'}</td>
                      <td>{s.attempts}</td>
                      <td>{pct(s.accuracy)}</td>
                      <td>{secs(s.avgMs)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      <h2>Storico simulazioni</h2>
      {history.length === 0 ? (
        <p class="muted">
          Nessuna simulazione consegnata. <a href={href('simulazione')}>Prova una simulazione</a>.
        </p>
      ) : (
        <div class="table-wrap">
          <table class="data-table">
            <caption>Prove consegnate (dalla più recente)</caption>
            <thead>
              <tr>
                <th scope="col">Data</th>
                <th scope="col">S</th>
                <th scope="col">Voto</th>
                <th scope="col">C / E / B</th>
                <th scope="col">Soglia</th>
                <th scope="col">Azioni</th>
              </tr>
            </thead>
            <tbody>
              {history.map((r) => (
                <tr key={r.key ?? r.ts}>
                  <th scope="row">
                    {new Date(r.ts).toLocaleString('it-IT', {
                      dateStyle: 'medium',
                      timeStyle: 'short',
                    })}
                    {r.settings.shared && (
                      <>
                        {' '}
                        <span class="badge">condivisa</span>
                      </>
                    )}
                  </th>
                  <td>
                    {Number.isInteger(r.scaledScore) ? r.scaledScore : r.scaledScore.toFixed(2)}
                    {r.total !== 48 && <span class="muted small"> ({r.total} dom.)</span>}
                  </td>
                  <td>{formatGrade(r.grade)}</td>
                  <td>
                    {r.correct} / {r.wrong} / {r.blank}
                  </td>
                  <td>{r.settings.threshold}</td>
                  <td>
                    {r.key &&
                      (confirmExamKey === r.key ? (
                        <span class="toolbar">
                          <button
                            type="button"
                            class="btn small danger"
                            onClick={() =>
                              void deleteExamRecord(r.key!)
                                .then(() => {
                                  setConfirmExamKey(null);
                                  reload();
                                  showToast('Simulazione eliminata dallo storico');
                                })
                                .catch(() => showToast('Impossibile eliminare la simulazione'))
                            }
                          >
                            Conferma
                          </button>
                          <button
                            type="button"
                            class="btn small"
                            onClick={() => setConfirmExamKey(null)}
                          >
                            Annulla
                          </button>
                        </span>
                      ) : (
                        <button
                          type="button"
                          class="btn small danger"
                          onClick={() => setConfirmExamKey(r.key!)}
                        >
                          Elimina
                        </button>
                      ))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <BackupPanel onRestored={reload} onExported={() => setExportTick((n) => n + 1)} />
      <ResetPanel
        onReset={() => {
          setConfirmExamKey(null);
          setResetTick((n) => n + 1);
          reload();
        }}
      />
    </section>
  );
}

function Heatmap(props: { cells: HeatCell[] }) {
  const { cells } = props;
  const ref = useRef<HTMLDivElement>(null);
  // Su schermi stretti la griglia scorre: si parte dai giorni più recenti.
  useLayoutEffect(() => {
    if (ref.current) ref.current.scrollLeft = ref.current.scrollWidth;
  }, [cells]);
  const active = cells.filter((c) => c.count > 0).length;
  const total = cells.reduce((s, c) => s + c.count, 0);
  const s = streak(cells);
  // Colonne = settimane (lunedì in alto): celle vuote prima del primo giorno.
  const first = cells[0];
  const lead = first ? (dayToDate(first.day).getDay() + 6) % 7 : 0;
  const summary = `Ultimi ${cells.length} giorni: ${active} giorni di studio, ${total} risposte; serie attuale ${s} ${s === 1 ? 'giorno' : 'giorni'}.`;
  return (
    <figure class="heatmap-wrap">
      <div class="heatmap" role="img" aria-label={summary} ref={ref}>
        {Array.from({ length: lead }, (_, i) => (
          <span key={`p${i}`} class="heat-cell pad" aria-hidden="true" />
        ))}
        {cells.map((c) => (
          <span
            key={c.day}
            class={`heat-cell l${heatLevel(c.count)}`}
            title={`${dateLabel(c.day)}: ${c.count} risposte${c.count ? `, ${c.correct} corrette` : ''}`}
            aria-hidden="true"
          />
        ))}
      </div>
      <figcaption class="small">
        {summary}{' '}
        <span class="heat-legend" aria-hidden="true">
          meno <span class="heat-cell l0" />
          <span class="heat-cell l1" />
          <span class="heat-cell l2" />
          <span class="heat-cell l3" />
          <span class="heat-cell l4" /> più
        </span>
      </figcaption>
    </figure>
  );
}

function BackupPanel(props: { onRestored: () => void; onExported?: () => void }) {
  const [pending, setPending] = useState<Backup | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const doExport = async () => {
    try {
      const b = await exportBackup(await getStore(), localStorage);
      const blob = new Blob([JSON.stringify(b, null, 1)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = backupFileName();
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      saveLastExport(new Date().toISOString());
      props.onExported?.();
      showToast('Backup esportato');
    } catch {
      setError(
        'Esportazione non riuscita: lo spazio di archiviazione del browser non è leggibile.',
      );
    }
  };

  const onFile = async (e: Event) => {
    const input = e.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    setPending(null);
    setError('');
    if (!file) return;
    if (file.size > 50_000_000) {
      setError('File troppo grande per essere un backup di questa app.');
      return;
    }
    let text: string;
    try {
      text = await file.text();
    } catch {
      setError('Impossibile leggere il file selezionato. I tuoi dati non sono stati modificati.');
      return;
    }
    const r = parseBackup(text);
    if (r.ok) {
      setPending(r.backup);
      setTimeout(() => document.getElementById('backup-confirm')?.focus(), 0);
    } else setError(`Importazione rifiutata: ${r.error} I tuoi dati non sono stati modificati.`);
  };

  const confirm = async () => {
    if (!pending) return;
    setBusy(true);
    try {
      await restoreBackup(pending, await getStore(), localStorage);
      setPending(null);
      showToast('Backup ripristinato: ricarico la pagina…');
      props.onRestored();
      // Tema, accessibilità e preferenze si applicano all'avvio.
      setTimeout(() => window.location.reload(), 800);
    } catch {
      setError('Ripristino non riuscito: i dati precedenti sono rimasti invariati.');
    } finally {
      setBusy(false);
    }
  };

  const sum = pending ? summarizeBackup(pending) : null;
  return (
    <section class="backup" aria-labelledby="backup-h">
      <h2 id="backup-h">Backup dei dati</h2>
      <p>
        Tutto resta nel tuo browser. Esporta un file JSON per conservare i progressi o spostarli su
        un altro dispositivo; l’import sostituisce tutti i dati attuali.
      </p>
      <p class="toolbar">
        <button type="button" class="btn" onClick={() => void doExport()}>
          Esporta backup
        </button>
        <label class="btn file-btn">
          Importa backup…
          <input
            type="file"
            accept="application/json,.json"
            class="visually-hidden"
            onChange={(e) => void onFile(e)}
          />
        </label>
      </p>
      {error && (
        <p class="notice error" role="alert">
          {error}
        </p>
      )}
      {pending && sum && (
        <div
          class="notice"
          id="backup-confirm"
          tabIndex={-1}
          role="group"
          aria-label="Conferma import"
        >
          <p>
            Backup del{' '}
            {pending.exportedAt
              ? new Date(pending.exportedAt).toLocaleString('it-IT')
              : 'data sconosciuta'}
            : {sum.attempts} risposte, {sum.review} carte di ripasso, {sum.exams} simulazioni,{' '}
            {sum.bookmarks} preferiti. <strong>I dati attuali verranno sostituiti.</strong>
          </p>
          <p class="toolbar">
            <button
              type="button"
              class="btn primary"
              disabled={busy}
              onClick={() => void confirm()}
            >
              Sostituisci i dati
            </button>
            <button type="button" class="btn" onClick={() => setPending(null)}>
              Annulla
            </button>
          </p>
        </div>
      )}
    </section>
  );
}

type ResetMode = 'stats' | 'review' | 'all';

const RESET_DESC: Record<ResetMode, string> = {
  stats:
    'Verranno eliminati tutti i tentativi e lo storico delle simulazioni. Le carte del ripasso, i preferiti, il tema e le preferenze di accessibilità resteranno invariati.',
  review:
    'Verranno rimosse tutte le carte dalla coda del ripasso spaziato Leitner. Statistiche, preferiti, tema e accessibilità resteranno invariati.',
  all: 'Verranno eliminati tentativi, storico, eventuale simulazione in corso, carte di ripasso, preferiti e data dell’appello. Tema, accessibilità e soglia T resteranno invariati.',
};

function ResetPanel(props: { onReset: () => void }) {
  const [pending, setPending] = useState<ResetMode | null>(null);
  const [busy, setBusy] = useState(false);

  const run = async () => {
    if (!pending) return;
    setBusy(true);
    try {
      if (pending === 'stats') {
        await clearStudyStats();
        showToast('Statistiche e storico azzerati');
      } else if (pending === 'review') {
        await clearReviewCards();
        showToast('Carte di ripasso svuotate');
      } else {
        await clearAllProgress();
        window.dispatchEvent(new CustomEvent('app:bookmarks'));
        showToast('Tutti i progressi sono stati azzerati');
      }
      setPending(null);
      props.onReset();
    } catch {
      showToast('Operazione non riuscita: riprova.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section class="backup" aria-labelledby="reset-h">
      <h2 id="reset-h">Azzera dati</h2>
      <p>
        Puoi ripartire da zero eliminando solo le statistiche, solo il ripasso oppure tutti i
        progressi salvati nel browser (consigliato prima di esportare un backup).
      </p>
      <p class="toolbar">
        <button type="button" class="btn" onClick={() => setPending('stats')}>
          Azzera statistiche e storico
        </button>
        <button type="button" class="btn" onClick={() => setPending('review')}>
          Svuota carte di ripasso
        </button>
        <button type="button" class="btn danger" onClick={() => setPending('all')}>
          Azzera tutti i progressi
        </button>
      </p>
      {pending && (
        <div class="notice" role="alertdialog" aria-labelledby="reset-confirm-t">
          <p id="reset-confirm-t">
            <strong>Confermi l’operazione?</strong> {RESET_DESC[pending]}
          </p>
          <p class="toolbar">
            <button type="button" class="btn danger" disabled={busy} onClick={() => void run()}>
              Conferma
            </button>
            <button type="button" class="btn" disabled={busy} onClick={() => setPending(null)}>
              Annulla
            </button>
          </p>
        </div>
      )}
    </section>
  );
}
