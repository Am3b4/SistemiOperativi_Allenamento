import { useCallback, useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { loadBanks } from '../../../content/bank';
import {
  DSA_DEFAULTS,
  EXAM,
  EXAM_QUOTAS,
  EXAM_SECTIONS,
  sectionOfArea,
} from '../../../content/exam';
import { kindById } from '../../../content/kinds';
import { theoryRefOf } from '../../../content/theory';
import { AREAS } from '../../../content/topics';
import {
  answer,
  board,
  composeExam,
  createSession,
  goTo,
  gradeSession,
  isExamSession,
  isSubmitted,
  remainingMs,
  resume,
  submit,
  toggleFlag,
  type ExamResult,
  type ExamSession,
} from '../../engine/exam';
import type { BankItem, Question } from '../../engine/question';
import { newSeed } from '../../engine/rng';
import { formatGrade, maxScore } from '../../engine/scoring';
import { hasGenerator } from '../../generators';
import { recordAnswers } from '../../storage/review';
import { getStore } from '../../storage/kv';
import { BookmarkButton } from '../components/BookmarkButton';
import { LETTERS, optionOfKey, QuestionView } from '../components/QuestionView';
import { Md } from '../components/Md';
import { TheoryDrawer, targetOfRef, type DrawerTarget } from '../components/TheoryDrawer';
import {
  cleanPrefs,
  formatClock,
  formatDuration,
  materialize,
  parseSharedSeed,
  settingsFromPrefs,
  sharedHash,
  timerAnnouncement,
  type ExamPrefs,
} from '../exam';
import { loadPrefs, savePrefs } from '../prefs';
import { href } from '../router';
import { copyText } from '../toast';

const CURRENT = 'current';
/** Lezioni in prova (la Parte 5 non ne fa parte). */
const EXAM_LESSONS = EXAM_QUOTAS.flatMap((q) => q.lessons);

/** 'Sezione 2 · Virtualizzazione' per la tipologia (vuoto se fuori prova). */
const sectionLabel = (kind: string): string => {
  const i = sectionOfArea(kindById(kind)?.examArea);
  return i < 0 ? '' : `Sezione ${i + 1} · ${EXAM_SECTIONS[i]!.title}`;
};
const areaLabel = (id: string) => AREAS.find((a) => a.id === id)?.label ?? id;
const shareUrl = (seed: number) =>
  `${window.location.origin}${window.location.pathname}${sharedHash(seed)}`;

/** Salva storico e tentativi una sola volta per prova (chiave = istante di avvio). */
async function recordResult(s: ExamSession, qs: Question[], res: ExamResult) {
  const store = await getStore();
  const key = `h-${s.startedAt}`;
  if (await store.get('exams', key)) return;
  await store.set('exams', key, {
    ts: s.submittedAt,
    seed: s.seed,
    settings: s.settings,
    autoSubmitted: s.autoSubmitted,
    ...res.summary,
    areas: res.areas,
  });
  await recordAnswers(
    qs.map((q, i) => ({
      qid: q.id,
      kind: q.kind,
      lesson: q.lesson,
      outcome: res.outcomes[i]!,
      ms: Math.round(s.timeMs[i] ?? 0),
      ts: s.submittedAt ?? Date.now(),
      mode: 'simulazione' as const,
    })),
    store,
  );
}

export function Exam(props: { params: string[] }) {
  const sharedSeed = props.params[0] === 'condivisa' ? parseSharedSeed(props.params[1]) : null;
  const badShared = props.params[0] === 'condivisa' && sharedSeed === null;

  const [bank, setBank] = useState<BankItem[] | null>(null);
  const [session, setSession] = useState<ExamSession | null | undefined>(undefined);
  const [prefs, setPrefs] = useState<ExamPrefs>(loadPrefs);
  const [now, setNow] = useState(() => Date.now());
  const [announce, setAnnounce] = useState('');
  const [confirmAction, setConfirmAction] = useState<'submit' | 'abandon' | null>(null);
  /** Teoria aperta dalla revisione (dopo la consegna). */
  const [drawer, setDrawer] = useState<DrawerTarget | null>(null);
  const [filter, setFilter] = useState<'tutte' | 'errori' | 'vuote'>('tutte');
  const [printing, setPrinting] = useState<{ paper: Question[]; solutions: boolean } | null>(null);
  /** Prova salvata con il formato precedente (4 opzioni, 30 minuti): non si può riprendere. */
  const [outdated, setOutdated] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Caricamento: banche (lazy) + eventuale prova salvata.
  useEffect(() => {
    let alive = true;
    void Promise.all([
      loadBanks(EXAM_LESSONS),
      getStore().then((st) => st.get<unknown>('exams', CURRENT).catch(() => undefined)),
    ])
      .then(([b, saved]) => {
        if (!alive) return;
        setBank(b);
        const valid = isExamSession(saved);
        setOutdated(!!saved && !valid);
        setSession(valid ? resume(saved, Date.now()) : null);
      })
      .catch(() => alive && setError('Impossibile caricare i quesiti.'));
    return () => {
      alive = false;
    };
  }, []);

  const bankById = useMemo(() => new Map((bank ?? []).map((b) => [b.id, b])), [bank]);

  const questions = useMemo(() => {
    if (!session || !bank) return null;
    const qs = session.entries.map((e) => materialize(e, bankById));
    return qs.every((q): q is Question => q !== null) ? qs : null;
  }, [session?.entries, bank, bankById]);

  const incompatible = !!session && !!bank && questions === null;

  // Persistenza della prova a ogni modifica.
  useEffect(() => {
    if (!session) return;
    void getStore()
      .then((st) => st.set('exams', CURRENT, session))
      .catch(() => undefined);
  }, [session]);

  const result = useMemo(
    () => (session && questions && isSubmitted(session) ? gradeSession(session, questions) : null),
    [session, questions],
  );

  useEffect(() => {
    if (session && questions && result)
      void recordResult(session, questions, result).catch(() => undefined);
  }, [result]);

  const running = !!session && !!questions && !isSubmitted(session);

  // Timer: consegna automatica a tempo scaduto e annunci a 5' e 1'.
  const prevRemaining = useRef<number | null>(null);
  useEffect(() => {
    if (!running) return;
    const tick = () => {
      const t = Date.now();
      setNow(t);
      setSession((s) => {
        if (!s || isSubmitted(s)) return s;
        const rem = remainingMs(s, t);
        const msg =
          prevRemaining.current === null ? null : timerAnnouncement(prevRemaining.current, rem);
        prevRemaining.current = rem;
        if (msg) setAnnounce(msg);
        if (rem <= 0) {
          setAnnounce('Tempo scaduto: la prova è stata consegnata automaticamente.');
          return submit(s, t, true);
        }
        return s;
      });
    };
    tick();
    const id = setInterval(tick, 500);
    return () => clearInterval(id);
  }, [running]);

  const focusQuestion = () => setTimeout(() => document.getElementById('exam-q')?.focus(), 0);
  const focusTop = () => setTimeout(() => document.getElementById('exam-title')?.focus(), 0);

  const start = (seed: number, shared: boolean) => {
    if (!bank) return;
    savePrefs(prefs);
    try {
      const settings = settingsFromPrefs(prefs, shared);
      const paper = composeExam(seed, { bank, hasGenerator }, settings.size);
      prevRemaining.current = null;
      setFilter('tutte');
      setConfirmAction(null);
      setSession(createSession(paper, settings, Date.now()));
      setOutdated(false);
      setAnnounce(`Prova iniziata: ${paper.entries.length} domande.`);
      focusQuestion();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Impossibile comporre la prova.');
    }
  };

  const discard = (keepHash = false) => {
    void getStore()
      .then((st) => st.del('exams', CURRENT))
      .catch(() => undefined);
    setSession(null);
    setConfirmAction(null);
    if (!keepHash && sharedSeed !== null) window.location.hash = href('simulazione');
    focusTop();
  };

  const move = useCallback((i: number) => {
    setSession((s) => (s ? goTo(s, i, Date.now()) : s));
    setConfirmAction(null);
    focusQuestion();
  }, []);

  const doSubmit = () => {
    setSession((s) => (s ? submit(s, Date.now()) : s));
    setConfirmAction(null);
    setAnnounce('Prova consegnata.');
    focusTop();
  };

  const printPaper = (paper: Question[], solutions: boolean) => setPrinting({ paper, solutions });
  useEffect(() => {
    if (!printing) return;
    const done = () => setPrinting(null);
    window.addEventListener('afterprint', done, { once: true });
    const t = setTimeout(() => window.print(), 50);
    return () => {
      clearTimeout(t);
      window.removeEventListener('afterprint', done);
    };
  }, [printing]);

  // Tastiera (stato aggiornato via ref: i listener non vedono closure vecchie).
  const live = useRef({ session, running, move });
  live.current = { session, running, move };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const { session: s, running: r } = live.current;
      if (!s || !r) return;
      const el = e.target as HTMLElement | null;
      const tag = el?.tagName;
      if (tag === 'SELECT' || tag === 'TEXTAREA' || el?.isContentEditable) return;
      if (tag === 'INPUT' && (el as HTMLInputElement).type !== 'radio') return;
      if (document.querySelector('dialog[open]')) return;
      const idx = optionOfKey(e.key);
      if (idx >= 0) {
        e.preventDefault();
        setSession((x) => (x && x.answers[x.current] !== idx ? answer(x, idx, Date.now()) : x));
      }
    };
    const onNav = (e: Event) => {
      if (document.querySelector('dialog[open]')) return;
      const { session: s, move: m } = live.current;
      if (!s || !live.current.running) return;
      const d = (e as CustomEvent<number>).detail;
      const i = s.current + d;
      if (i >= 0 && i < s.entries.length) m(i);
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('app:nav', onNav);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('app:nav', onNav);
    };
  }, []);

  const printSheet = printing && (
    <PrintSheet paper={printing.paper} solutions={printing.solutions} />
  );

  if (error) {
    return (
      <section>
        <h1>Simulazione d’esame</h1>
        <p class="notice" role="alert">
          {error}
        </p>
      </section>
    );
  }
  if (session === undefined || !bank) return <p class="muted">Caricamento della simulazione…</p>;

  if (incompatible) {
    return (
      <section>
        <h1>Simulazione d’esame</h1>
        <p class="notice" role="alert">
          La prova salvata non è compatibile con questa versione del sito (alcuni quesiti non
          esistono più).
        </p>
        <button type="button" class="btn primary" onClick={() => discard()}>
          Scarta e inizia una nuova prova
        </button>
      </section>
    );
  }

  // ---------------------------------------------------------------- prova in corso
  if (session && questions && running) {
    const q = questions[session.current]!;
    const rem = remainingMs(session, now);
    const answered = session.answers.filter((a) => a !== null).length;
    const blank = session.entries.length - answered;
    const k = kindById(q.kind);
    const section = sectionLabel(q.kind);
    return (
      <section class="exam">
        <div class="visually-hidden" role="status" aria-live="polite" aria-atomic="true">
          {announce}
        </div>
        {sharedSeed !== null && session.seed !== sharedSeed && (
          <div class="notice" role="status">
            <p>
              Hai aperto la prova condivisa <span class="mono">#{sharedSeed}</span>, ma hai una
              simulazione già in corso.
            </p>
            <p class="toolbar">
              <button type="button" class="btn primary" onClick={() => discard(true)}>
                Scarta e apri prova condivisa
              </button>
            </p>
          </div>
        )}
        <div class="exam-bar">
          <div class="exam-bar-meta">
            <h1 id="exam-title" tabIndex={-1} class="exam-title">
              Simulazione
            </h1>
            <p class={`exam-clock${rem <= 5 * 60_000 ? ' warn' : ''}`}>
              <span class="visually-hidden">Tempo residuo: </span>
              <span role="timer" aria-live="off" class="mono">
                {formatClock(rem)}
              </span>
            </p>
            <p class="small">
              Risposte {answered}/{session.entries.length}
            </p>
          </div>
          <div class="toolbar exam-bar-actions">
            <button type="button" class="btn small" onClick={() => setConfirmAction('abandon')}>
              Abbandona
            </button>
            <button
              type="button"
              class="btn small primary"
              onClick={() => setConfirmAction('submit')}
            >
              Consegna
            </button>
          </div>
        </div>

        {confirmAction === 'submit' && (
          <div class="notice exam-confirm" role="alertdialog" aria-labelledby="confirm-t">
            <p id="confirm-t">
              <strong>Consegnare la prova?</strong>{' '}
              {blank > 0
                ? `Hai ${blank} ${blank === 1 ? 'domanda' : 'domande'} senza risposta (valgono 0).`
                : 'Hai risposto a tutte le domande.'}
            </p>
            <p class="toolbar">
              <button type="button" class="btn primary" onClick={doSubmit}>
                Sì, consegna
              </button>
              <button type="button" class="btn" onClick={() => setConfirmAction(null)}>
                Continua la prova
              </button>
            </p>
          </div>
        )}

        {confirmAction === 'abandon' && (
          <div class="notice exam-confirm" role="alertdialog" aria-labelledby="confirm-abandon">
            <p id="confirm-abandon">
              <strong>Abbandonare la prova in corso?</strong> Le risposte non verranno salvate né
              nello storico né nel ripasso.
            </p>
            <p class="toolbar">
              <button type="button" class="btn danger" onClick={() => discard()}>
                Sì, abbandona
              </button>
              <button type="button" class="btn" onClick={() => setConfirmAction(null)}>
                Continua la prova
              </button>
            </p>
          </div>
        )}

        <Board session={session} onGo={move} />

        <article class="card-q" aria-labelledby="exam-q">
          <p class="q-meta small">
            {section && <span class="badge">{section}</span>}{' '}
            <span class="badge">Lez. {q.lesson}</span> <span>{k?.label}</span>
            {session.flagged[session.current] && <span class="badge">⚑ da rivedere</span>}
          </p>
          <QuestionView
            key={q.id}
            q={q}
            selected={session.answers[session.current] ?? null}
            onSelect={(i) => setSession((s) => (s ? answer(s, i, Date.now()) : s))}
            checked={false}
            headingId="exam-q"
            number={session.current + 1}
          />
          <div class="toolbar q-actions">
            <button
              type="button"
              class="btn"
              disabled={session.current === 0}
              onClick={() => move(session.current - 1)}
            >
              ← Precedente
            </button>
            <button
              type="button"
              class="btn"
              disabled={session.current === session.entries.length - 1}
              onClick={() => move(session.current + 1)}
            >
              Successiva →
            </button>
            <button
              type="button"
              class="btn"
              aria-pressed={session.flagged[session.current]}
              onClick={() => setSession((s) => (s ? toggleFlag(s, Date.now()) : s))}
            >
              {session.flagged[session.current] ? 'Togli «da rivedere»' : 'Segna da rivedere'}
            </button>
            <button
              type="button"
              class="btn"
              disabled={session.answers[session.current] === null}
              onClick={() => setSession((s) => (s ? answer(s, null, Date.now()) : s))}
            >
              Lascia in bianco
            </button>
            <BookmarkButton q={q} />
          </div>
          <p class="hint">
            Tasti: <kbd>1</kbd>–<kbd>5</kbd> o <kbd>A</kbd>–<kbd>E</kbd> per rispondere,{' '}
            <kbd>Alt</kbd>+<kbd>←</kbd>/<kbd>→</kbd> per cambiare domanda. La prova si salva da
            sola: puoi chiudere la pagina e riprenderla (il tempo continua a scorrere).
          </p>
        </article>
      </section>
    );
  }

  // ---------------------------------------------------------------- revisione
  // Un link condiviso con un altro seed apre l'avvio della nuova prova, non la vecchia revisione.
  if (session && questions && result && (sharedSeed === null || session.seed === sharedSeed)) {
    const s = result.summary;
    const visible = questions
      .map((q, i) => ({ q, i }))
      .filter(
        ({ i }) =>
          filter === 'tutte' ||
          (filter === 'errori' && result.outcomes[i] === 'wrong') ||
          (filter === 'vuote' && result.outcomes[i] === 'blank'),
      );
    const passed = s.grade !== 'INS';
    return (
      <section class={`exam${printing ? ' is-printing' : ''}`}>
        <div class="visually-hidden" role="status" aria-live="polite" aria-atomic="true">
          {announce}
        </div>
        <div class="screen-only">
          <h1 id="exam-title" tabIndex={-1}>
            Risultato della simulazione
          </h1>
          {session.autoSubmitted && (
            <p class="notice">Tempo scaduto: la prova è stata consegnata automaticamente.</p>
          )}
          <div class={`feedback ${passed ? 'ok' : 'ko'} exam-result`}>
            <p class="exam-grade">
              <strong>{passed ? `Superata: voto ${formatGrade(s.grade)}` : 'Insufficiente'}</strong>
              {s.roundedGrade !== null && <span> (≈ {s.roundedGrade}/24 allo scritto)</span>}
            </p>
            <dl class="exam-stats">
              <div>
                <dt>Punteggio S</dt>
                <dd>
                  {s.score} / {maxScore(s.total)}
                  {s.total !== EXAM.questions &&
                    ` (riproporzionato: ${s.scaledScore.toFixed(2)} / 96)`}
                </dd>
              </div>
              <div>
                <dt>Soglia T</dt>
                <dd>{session.settings.threshold}</dd>
              </div>
              <div>
                <dt>Corrette</dt>
                <dd>
                  {s.correct} (+{s.correct * 2})
                </dd>
              </div>
              <div>
                <dt>Errate</dt>
                <dd>
                  {s.wrong} (−{s.wrong})
                </dd>
              </div>
              <div>
                <dt>Non date</dt>
                <dd>{s.blank}</dd>
              </div>
              <div>
                <dt>Tempo usato</dt>
                <dd>{formatDuration((session.submittedAt ?? 0) - session.startedAt)}</dd>
              </div>
            </dl>
          </div>

          <table class="history exam-areas">
            <caption>Punteggio per area</caption>
            <thead>
              <tr>
                <th scope="col">Area</th>
                <th scope="col">Domande</th>
                <th scope="col">C / E / B</th>
                <th scope="col">Punti</th>
              </tr>
            </thead>
            <tbody>
              {result.areas.map((a) => (
                <tr key={a.area}>
                  <th scope="row">{areaLabel(a.area)}</th>
                  <td>{a.questions}</td>
                  <td>
                    {a.correct} / {a.wrong} / {a.blank}
                  </td>
                  <td>
                    {a.score} / {a.max}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <div class="toolbar">
            <button type="button" class="btn primary" onClick={() => discard()}>
              Nuova prova
            </button>
            {session.settings.size === EXAM.questions && (
              <button
                type="button"
                class="btn"
                onClick={() => copyText(shareUrl(session.seed), 'Link della prova copiato')}
              >
                Copia link della stessa prova
              </button>
            )}
            <button type="button" class="btn" onClick={() => printPaper(questions, false)}>
              Stampa senza soluzioni
            </button>
            <button type="button" class="btn" onClick={() => printPaper(questions, true)}>
              Stampa con soluzioni
            </button>
          </div>

          <fieldset class="tabs-field">
            <legend>Mostra</legend>
            {(
              [
                ['tutte', `Tutte (${questions.length})`],
                ['errori', `Solo errori (${s.wrong})`],
                ['vuote', `Solo non date (${s.blank})`],
              ] as const
            ).map(([v, label]) => (
              <label key={v} class="check">
                <input
                  type="radio"
                  name="exam-filter"
                  checked={filter === v}
                  onChange={() => setFilter(v)}
                />
                <span>{label}</span>
              </label>
            ))}
          </fieldset>

          {visible.length === 0 && <p class="muted">Nessuna domanda in questa vista.</p>}
          <ol class="exam-review">
            {visible.map(({ q, i }) => {
              const o = result.outcomes[i]!;
              const chosen = session.answers[i] ?? null;
              return (
                <li key={q.id} class="card-q">
                  <p class="q-meta small">
                    <span class={`badge outcome-${o}`}>
                      {o === 'correct'
                        ? '✓ Corretta +2'
                        : o === 'wrong'
                          ? '✗ Errata −1'
                          : '○ Non data 0'}
                    </span>
                    <span class="badge">Lez. {q.lesson}</span>
                    <span>{kindById(q.kind)?.label}</span>
                    <span class="muted">· {formatDuration(session.timeMs[i] ?? 0)}</span>
                  </p>
                  <QuestionView
                    q={q}
                    selected={chosen}
                    onSelect={() => undefined}
                    checked
                    number={i + 1}
                  />
                  <div class="feedback partial">
                    <p>
                      <strong>Risposta corretta: {LETTERS[q.correct]}</strong>
                      {chosen !== null && o === 'wrong' && ` · tua: ${LETTERS[chosen]}`}
                    </p>
                    <Md src={q.explanation} />
                    {q.sourceRef && <p class="muted small">Rif.: {q.sourceRef}</p>}
                    {theoryRefOf(q) && (
                      <button
                        type="button"
                        class="btn"
                        aria-haspopup="dialog"
                        onClick={() => setDrawer(targetOfRef(theoryRefOf(q)!))}
                      >
                        Teoria
                      </button>
                    )}{' '}
                    <BookmarkButton q={q} />
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
        {printSheet}
        <TheoryDrawer open={drawer !== null} target={drawer} onClose={() => setDrawer(null)} />
      </section>
    );
  }

  // ---------------------------------------------------------------- avvio
  const seedToStart = sharedSeed ?? null;
  const update = (patch: Partial<ExamPrefs>) =>
    setPrefs((p) => {
      const next = cleanPrefs({ ...p, ...patch });
      savePrefs(next);
      return next;
    });
  const settings = settingsFromPrefs(prefs, seedToStart !== null);
  const minutes = Math.round((EXAM.minutes * (100 + settings.extraPercent)) / 100);
  const previewPaper = (seed: number) => {
    const paper = composeExam(seed, { bank, hasGenerator }, settings.size);
    return paper.entries.map((e) => materialize(e, bankById)).filter((q): q is Question => !!q);
  };
  return (
    <section class={`exam${printing ? ' is-printing' : ''}`}>
      <div class="screen-only">
        <h1 id="exam-title" tabIndex={-1}>
          Simulazione d’esame
        </h1>
        {outdated && (
          <p class="notice" role="status">
            La prova lasciata in sospeso usava il formato precedente (4 opzioni, 30 minuti) e non si
            può riprendere. Storico e statistiche sono rimasti.
          </p>
        )}
        {badShared && (
          <p class="notice" role="alert">
            Il codice della prova condivisa non è valido: puoi iniziare una prova nuova.
          </p>
        )}
        {seedToStart !== null && (
          <p class="notice">
            Prova condivisa <span class="mono">#{seedToStart}</span>: chi apre questo link riceve
            esattamente le stesse domande, con gli stessi dati e lo stesso ordine delle opzioni.
          </p>
        )}
        <p class="lead">
          {settings.size} domande a 5 opzioni in {minutes} minuti, divise in 4 sezioni uguali:{' '}
          {EXAM_SECTIONS.map((s) => s.title.toLowerCase()).join(', ')}. Corretta +2, non data 0,
          errata −1; voto = 18 + 6·(S − T)/(96 − T), insufficiente se S &lt; T.
        </p>
        <form
          class="exam-setup"
          onSubmit={(e) => {
            e.preventDefault();
            start(seedToStart ?? newSeed(), seedToStart !== null);
          }}
        >
          <label>
            Soglia di sufficienza T
            <input
              type="number"
              inputMode="numeric"
              min={0}
              max={95}
              value={prefs.threshold}
              onChange={(e) => update({ threshold: Number(e.currentTarget.value) })}
            />
          </label>
          <fieldset>
            <legend>Modalità DSA</legend>
            <label class="check">
              <input
                type="radio"
                name="dsa"
                checked={prefs.dsa === 'nessuna'}
                onChange={() => update({ dsa: 'nessuna' })}
              />
              <span>Nessuna</span>
            </label>
            <label class="check">
              <input
                type="radio"
                name="dsa"
                checked={prefs.dsa === 'tempo'}
                onChange={() => update({ dsa: 'tempo' })}
              />
              <span>Tempo extra</span>
            </label>
            {prefs.dsa === 'tempo' && (
              <label class="indent">
                Tempo extra (%)
                <input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={100}
                  value={prefs.extraPercent}
                  onChange={(e) => update({ extraPercent: Number(e.currentTarget.value) })}
                />
              </label>
            )}
            <label class="check">
              <input
                type="radio"
                name="dsa"
                checked={prefs.dsa === 'ridotta'}
                disabled={seedToStart !== null}
                onChange={() => update({ dsa: 'ridotta' })}
              />
              <span>
                Prova ridotta ({DSA_DEFAULTS.reducedQuestions} domande, punteggio riproporzionato su
                96)
                {seedToStart !== null && ' — non disponibile per le prove condivise'}
              </span>
            </label>
            <p class="hint">Regole DSA indicative: verificale con il docente.</p>
          </fieldset>
          <p class="toolbar">
            <button type="submit" class="btn primary">
              Inizia la prova
            </button>
            {seedToStart !== null && (
              <a class="btn" href={href('simulazione')}>
                Prova nuova (seed casuale)
              </a>
            )}
          </p>
        </form>
        {seedToStart !== null && (
          <div class="toolbar">
            <button
              type="button"
              class="btn"
              onClick={() => printPaper(previewPaper(seedToStart), false)}
            >
              Stampa il fascicolo
            </button>
            <button
              type="button"
              class="btn"
              onClick={() => printPaper(previewPaper(seedToStart), true)}
            >
              Stampa con soluzioni
            </button>
          </div>
        )}
        <p class="hint">
          Stesso formato della simulazione del corso: quasi tutte le domande sono di teoria, circa 8
          chiedono un calcolo breve. Gli esercizi lunghi con tabelle e la Parte 5 (sicurezza, SO
          mobile) si trovano in Allenamento. Niente formulario durante la prova.
        </p>
      </div>
      {printSheet}
    </section>
  );
}

/** Tabellone 1..N: stato (risposta / vuota) e «da rivedere», non solo a colori. */
function Board(props: { session: ExamSession; onGo: (i: number) => void }) {
  const cells = board(props.session);
  return (
    <nav class="exam-board" aria-label="Tabellone delle domande">
      <ol>
        {cells.map((c) => {
          const current = c.index === props.session.current;
          const label = `Domanda ${c.index + 1}: ${c.state === 'risposta' ? 'risposta data' : 'senza risposta'}${c.flagged ? ', da rivedere' : ''}`;
          return (
            <li key={c.index}>
              <button
                type="button"
                class={`cell ${c.state}${c.flagged ? ' flagged' : ''}`}
                aria-label={label}
                aria-current={current ? 'step' : undefined}
                onClick={() => props.onGo(c.index)}
              >
                {c.index + 1}
                {c.flagged && (
                  <span class="exam-flag" aria-hidden="true">
                    ⚑
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ol>
      <p class="hint" aria-hidden="true">
        ■ risposta · □ vuota · ⚑ da rivedere
      </p>
    </nav>
  );
}

/** Fascicolo stampabile (visibile solo in stampa). */
function PrintSheet(props: { paper: Question[]; solutions: boolean }) {
  return (
    <div class="print-sheet">
      <h1>Simulazione d’esame — Sistemi Operativi</h1>
      <p>
        {props.paper.length} domande · +2 / 0 / −1 ·{' '}
        {props.solutions ? 'con soluzioni' : 'senza soluzioni'}
      </p>
      <ol>
        {props.paper.map((q, n) => (
          <li key={q.id} class="print-q">
            {sectionLabel(q.kind) !== sectionLabel(props.paper[n - 1]?.kind ?? '') && (
              <h2>{sectionLabel(q.kind)}</h2>
            )}
            <Md src={q.stem} />
            <ol class="print-opts" type="A">
              {q.options.map((o, i) => (
                <li key={i}>
                  <Md src={o} inline />
                  {props.solutions && i === q.correct && <strong> ✓</strong>}
                </li>
              ))}
            </ol>
            {props.solutions && (
              <div class="print-sol">
                <strong>Risposta: {LETTERS[q.correct]}.</strong> <Md src={q.explanation} />
              </div>
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}
