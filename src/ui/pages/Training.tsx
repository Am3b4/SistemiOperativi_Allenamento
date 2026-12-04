import { useCallback, useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { BANK_LESSONS, loadBank, loadBanks } from '../../../content/bank';
import { kindById } from '../../../content/kinds';
import { guideDocId, guideOfKind, theoryRefOf } from '../../../content/theory';
import { LESSONS } from '../../../content/topics';
import {
  buildQuestion,
  type BankItem,
  type Difficulty,
  type Question,
} from '../../engine/question';
import { newSeed, rng } from '../../engine/rng';
import { score, type Outcome } from '../../engine/scoring';
import { generate, hasGenerator } from '../../generators';
import { recordAttempt } from '../../storage/attempts';
import { parseHash } from '../router';
import { LETTERS, QuestionView } from '../components/QuestionView';
import { Md } from '../components/Md';
import { TheoryDrawer, targetOfRef, type DrawerTarget } from '../components/TheoryDrawer';
import {
  ALL,
  availableKinds,
  availableLessons,
  buildPool,
  filterFromRoute,
  pickNext,
  poolSize,
  routeFromFilter,
  type Availability,
  type TrainingFilter,
  type TypeFilter,
} from '../training';

const AV: Availability = { bankLessons: BANK_LESSONS, hasGenerator };
const RECENT_MAX = 15;

type Status = 'answering' | 'checked' | 'revealed';

interface Current {
  q: Question;
  startedAt: number;
  /** Difficoltà con cui è stato generato (solo per i generati). */
  genDifficulty?: Difficulty;
}

function currentQuery(): string {
  const h = window.location.hash;
  const i = h.indexOf('?');
  return i >= 0 ? h.slice(i + 1) : '';
}

function lessonLabel(id: string): string {
  const l = LESSONS.find((x) => x.id === id);
  return l ? `${l.id} · ${l.title}` : id;
}

export function Training(props: { params: string[] }) {
  const [filter, setFilter] = useState<TrainingFilter>(() =>
    filterFromRoute(props.params, currentQuery()),
  );
  const [bank, setBank] = useState<BankItem[] | null>(null);
  const [cur, setCur] = useState<Current | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const [status, setStatus] = useState<Status>('answering');
  const [tally, setTally] = useState<Record<Outcome, number>>({ correct: 0, wrong: 0, blank: 0 });
  const [announce, setAnnounce] = useState('');
  const [drawer, setDrawer] = useState<DrawerTarget | null>(null);
  const recent = useRef<string[]>([]);
  const picker = useRef(rng(newSeed()));

  // Navigazione esterna verso un altro #/allenamento/... ⇒ riallinea i filtri.
  useEffect(() => {
    const onHash = () => {
      const loc = parseHash(window.location.hash);
      if (loc.route === 'allenamento') setFilter(filterFromRoute(loc.params, currentQuery()));
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  // Filtri ⇒ URL (replaceState non genera hashchange).
  useEffect(() => {
    const target = routeFromFilter(filter);
    if (window.location.hash !== target) history.replaceState(null, '', target);
  }, [filter]);

  // Carica (lazy) le banche delle lezioni coinvolte.
  useEffect(() => {
    let alive = true;
    setBank(null);
    const p = filter.lesson === ALL ? loadBanks() : loadBank(filter.lesson);
    p.then((b) => alive && setBank(b)).catch(() => alive && setBank([]));
    return () => {
      alive = false;
    };
  }, [filter.lesson]);

  const pool = useMemo(() => (bank ? buildPool(filter, AV, bank) : null), [filter, bank]);

  const showGenerated = useCallback((kind: string, d: Difficulty) => {
    const q = generate(kind, newSeed(), d);
    setCur({ q, startedAt: Date.now(), genDifficulty: d });
  }, []);

  const next = useCallback(() => {
    setSelected(null);
    setStatus('answering');
    if (!pool) return;
    const p = pickNext(pool, picker.current, filter.difficulty, recent.current);
    if (!p) {
      setCur(null);
      return;
    }
    if (p.type === 'gen') {
      showGenerated(p.kind, p.difficulty);
    } else {
      recent.current = [p.item.id, ...recent.current].slice(0, RECENT_MAX);
      setCur({ q: buildQuestion(p.item, newSeed()), startedAt: Date.now() });
    }
  }, [pool, filter.difficulty, showGenerated]);

  // Nuovo pool ⇒ nuovo quesito.
  useEffect(() => {
    if (pool) next();
  }, [pool]);

  const focusQuestion = () => setTimeout(() => document.getElementById('training-q')?.focus(), 0);

  const finish = useCallback(
    (outcome: Outcome) => {
      if (!cur || status !== 'answering') return;
      setStatus(outcome === 'blank' ? 'revealed' : 'checked');
      setTally((t) => ({ ...t, [outcome]: t[outcome] + 1 }));
      const letter = LETTERS[cur.q.correct];
      setAnnounce(
        outcome === 'correct'
          ? `Risposta corretta: ${letter}.`
          : outcome === 'wrong'
            ? `Risposta errata. La risposta corretta è ${letter}.`
            : `Soluzione: la risposta corretta è ${letter}.`,
      );
      void recordAttempt({
        qid: cur.q.id,
        kind: cur.q.kind,
        lesson: cur.q.lesson,
        outcome,
        ms: Date.now() - cur.startedAt,
        ts: Date.now(),
        mode: 'allenamento',
      }).catch(() => undefined);
    },
    [cur, status],
  );

  const check = useCallback(() => {
    if (!cur || selected === null) return;
    finish(selected === cur.q.correct ? 'correct' : 'wrong');
  }, [cur, selected, finish]);

  const goNext = useCallback(() => {
    setAnnounce('');
    next();
    focusQuestion();
  }, [next]);

  const newData = useCallback(() => {
    if (!cur?.q.generated) return;
    setSelected(null);
    setStatus('answering');
    setAnnounce('Nuovi dati generati.');
    showGenerated(cur.q.kind, cur.genDifficulty ?? cur.q.difficulty);
    focusQuestion();
  }, [cur, showGenerated]);

  // Stato più recente per i listener globali (gli effetti girano dopo il paint: niente closure vecchie).
  const live = useRef({ status, cur, check, goNext });
  live.current = { status, cur, check, goNext };

  // Tastiera: 1–4 / A–D selezionano, Invio corregge o passa alla successiva.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const el = e.target as HTMLElement | null;
      const tag = el?.tagName;
      if (tag === 'SELECT' || tag === 'TEXTAREA' || el?.isContentEditable) return;
      if (tag === 'INPUT' && (el as HTMLInputElement).type !== 'radio') return;
      if (document.querySelector('dialog[open]')) return;
      const k = e.key.toLowerCase();
      const idx = ['1', '2', '3', '4'].indexOf(k) >= 0 ? Number(k) - 1 : 'abcd'.indexOf(k);
      const { status, cur, check, goNext } = live.current;
      if (idx >= 0 && k.length === 1 && status === 'answering' && cur) {
        e.preventDefault();
        setSelected(idx);
        return;
      }
      if (e.key === 'Enter' && tag !== 'BUTTON' && tag !== 'A') {
        e.preventDefault();
        if (status === 'answering') check();
        else goNext();
      }
    };
    const onCorrect = () => {
      const l = live.current;
      if (l.status === 'answering') l.check();
      else l.goNext();
    };
    const onNav = (e: Event) => {
      const l = live.current;
      if ((e as CustomEvent<number>).detail === 1 && l.status !== 'answering') l.goNext();
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('app:correct', onCorrect);
    window.addEventListener('app:nav', onNav);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('app:correct', onCorrect);
      window.removeEventListener('app:nav', onNav);
    };
  }, []);

  const lessons = availableLessons(AV);
  const kinds = availableKinds(filter.lesson, AV).filter(
    (k) => filter.type === 'tutti' || (filter.type === 'teoria') === (k.mode === 'teoria'),
  );
  const update = (patch: Partial<TrainingFilter>) => setFilter((f) => ({ ...f, ...patch }));
  const toggleKind = (id: string) =>
    update({
      kinds: filter.kinds.includes(id)
        ? filter.kinds.filter((k) => k !== id)
        : [...filter.kinds, id],
    });

  const done = status !== 'answering';
  const kind = cur ? kindById(cur.q.kind) : undefined;
  const theoryRef = cur ? theoryRefOf(cur.q) : undefined;
  const guide = cur?.q.generated ? guideOfKind(cur.q.kind) : undefined;
  const s = score(tally.correct, tally.wrong);

  return (
    <section class="training">
      <h1>Allenamento</h1>
      <details class="filters" open>
        <summary>Filtri</summary>
        <div class="filter-grid">
          <label>
            Lezione
            <select
              value={filter.lesson}
              onChange={(e) => update({ lesson: e.currentTarget.value, kinds: [] })}
            >
              <option value={ALL}>Tutte le lezioni disponibili</option>
              {lessons.map((l) => (
                <option key={l.id} value={l.id}>
                  {lessonLabel(l.id)}
                </option>
              ))}
            </select>
          </label>
          <label>
            Difficoltà
            <select
              value={String(filter.difficulty)}
              onChange={(e) =>
                update({
                  difficulty: Number(e.currentTarget.value) as TrainingFilter['difficulty'],
                })
              }
            >
              <option value="0">Qualsiasi</option>
              <option value="1">1 · base</option>
              <option value="2">2 · media</option>
              <option value="3">3 · avanzata</option>
            </select>
          </label>
          <label>
            Tipo
            <select
              value={filter.type}
              onChange={(e) => update({ type: e.currentTarget.value as TypeFilter, kinds: [] })}
            >
              <option value="tutti">Teoria ed esercizi</option>
              <option value="teoria">Solo teoria</option>
              <option value="esercizi">Solo esercizi</option>
            </select>
          </label>
        </div>
        <fieldset>
          <legend>Tipologie (nessuna selezione = tutte)</legend>
          <div class="kind-list">
            {kinds.map((k) => (
              <label key={k.id} class="check">
                <input
                  type="checkbox"
                  checked={filter.kinds.includes(k.id)}
                  onChange={() => toggleKind(k.id)}
                />
                <span>
                  {k.label}{' '}
                  <span class="badge">{k.mode === 'teoria' ? 'teoria' : 'esercizio'}</span>
                  {filter.lesson === ALL && <span class="muted small"> · Lez. {k.lesson}</span>}
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      </details>

      <p class="session-tally small" aria-label="Riepilogo della sessione">
        Sessione: <strong>{tally.correct}</strong> corrette · <strong>{tally.wrong}</strong> errate
        · <strong>{tally.blank}</strong> viste · punteggio <strong>{s}</strong> (+2 / 0 / −1)
      </p>

      <div class="visually-hidden" role="status" aria-live="polite" aria-atomic="true">
        {announce}
      </div>

      {!pool && <p class="muted">Caricamento dei quesiti…</p>}
      {pool && poolSize(pool) === 0 && (
        <p class="notice">
          Nessun quesito disponibile con questi filtri. Prova a cambiare difficoltà o tipologie.
        </p>
      )}

      <TheoryDrawer open={drawer !== null} target={drawer} onClose={() => setDrawer(null)} />

      {cur && (
        <article class="card-q" aria-labelledby="training-q">
          <p class="q-meta small">
            <span class="badge">Lez. {cur.q.lesson}</span> <span>{kind?.label}</span>{' '}
            <span class="badge">difficoltà {cur.q.difficulty}</span>{' '}
            {cur.q.generated && <span class="badge">dati generati</span>}
          </p>
          <QuestionView
            q={cur.q}
            selected={selected}
            onSelect={(i) => status === 'answering' && setSelected(i)}
            checked={done}
            headingId="training-q"
          />

          {done && (
            <div
              class={`feedback ${status === 'checked' && selected === cur.q.correct ? 'ok' : status === 'checked' ? 'ko' : 'partial'}`}
            >
              <p>
                <strong>
                  {status === 'revealed'
                    ? `Soluzione: ${LETTERS[cur.q.correct]}`
                    : selected === cur.q.correct
                      ? 'Corretto! +2'
                      : `Errato (−1). Risposta corretta: ${LETTERS[cur.q.correct]}`}
                </strong>
              </p>
              <Md src={cur.q.explanation} />
              {cur.q.sourceRef && <p class="muted small">Rif.: {cur.q.sourceRef}</p>}
            </div>
          )}

          <div class="toolbar q-actions">
            {!done ? (
              <>
                <button
                  type="button"
                  class="btn primary"
                  disabled={selected === null}
                  onClick={check}
                >
                  Correggi
                </button>
                <button type="button" class="btn" onClick={() => finish('blank')}>
                  Mostra soluzione
                </button>
              </>
            ) : (
              <button type="button" class="btn primary" onClick={goNext}>
                Prossima domanda
              </button>
            )}
            {cur.q.generated && (
              <button type="button" class="btn" onClick={newData}>
                Nuovi dati
              </button>
            )}
            {!done && (
              <button type="button" class="btn" onClick={goNext}>
                Salta
              </button>
            )}
            {theoryRef && (
              <button
                type="button"
                class="btn"
                aria-haspopup="dialog"
                onClick={() => setDrawer(targetOfRef(theoryRef))}
              >
                Teoria
              </button>
            )}
            {guide && (
              <button
                type="button"
                class="btn"
                aria-haspopup="dialog"
                onClick={() => setDrawer({ doc: guideDocId(guide.guide.id), anchor: guide.anchor })}
              >
                Guida
              </button>
            )}
          </div>
          <p class="hint">
            Tasti: <kbd>1</kbd>–<kbd>4</kbd> o <kbd>A</kbd>–<kbd>D</kbd> per scegliere,{' '}
            <kbd>Invio</kbd> per correggere e poi passare alla successiva.{' '}
            <span class="mono">{cur.q.id}</span>
          </p>
        </article>
      )}
    </section>
  );
}
