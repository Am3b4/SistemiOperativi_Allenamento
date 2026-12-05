import type { ComponentChildren } from 'preact';
import { useCallback, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { kindById } from '../../../content/kinds';
import { guideDocId, guideOfKind, theoryRefOf } from '../../../content/theory';
import type { Difficulty, Question } from '../../engine/question';
import type { Outcome } from '../../engine/scoring';
import type { AttemptMode } from '../../storage/attempts';
import { recordAnswers } from '../../storage/review';
import { BookmarkButton } from './BookmarkButton';
import { Md } from './Md';
import { LETTERS, QuestionView } from './QuestionView';
import { TheoryDrawer, targetOfRef, type DrawerTarget } from './TheoryDrawer';

/** Quesito mostrato in una sessione (Allenamento, Ripasso, Sprint, Preferiti). */
export interface DrillItem {
  q: Question;
  startedAt: number;
  /** Difficoltà con cui è stato generato (solo per i generati). */
  genDifficulty?: Difficulty;
}

export interface DrillProps {
  item: DrillItem | null;
  mode: AttemptMode;
  headingId: string;
  /** Chiamata una volta per quesito, dopo la correzione o «Mostra soluzione». */
  onAnswered?: (outcome: Outcome, q: Question) => void;
  onNext: () => void;
  /** «Nuovi dati» per i generati (assente ⇒ pulsante nascosto). */
  onNewData?: () => void;
  nextLabel?: string;
  /** Pulsante «Salta» prima della risposta (default sì). */
  skip?: boolean;
  /** Contenuto extra nella riga dei metadati. */
  meta?: ComponentChildren;
}

/**
 * Sessione a domande singole: correzione immediata, spiegazione, teoria/guida, preferiti, tastiera
 * (`1–4`/`A–D`, `Invio`, `Ctrl+Invio`, `Alt+→`). Registra tentativo e carta Leitner.
 */
export function Drill(props: DrillProps) {
  const [announce, setAnnounce] = useState('');
  const [drawer, setDrawer] = useState<DrawerTarget | null>(null);
  const item = props.item;
  return (
    <>
      <div class="visually-hidden" role="status" aria-live="polite" aria-atomic="true">
        {announce}
      </div>
      <TheoryDrawer open={drawer !== null} target={drawer} onClose={() => setDrawer(null)} />
      {item && (
        <DrillCard
          key={`${item.q.id}@${item.startedAt}`}
          {...props}
          item={item}
          announce={setAnnounce}
          openDrawer={setDrawer}
        />
      )}
    </>
  );
}

type Status = 'answering' | 'checked' | 'revealed';

function DrillCard(
  props: DrillProps & {
    item: DrillItem;
    announce: (s: string) => void;
    openDrawer: (t: DrawerTarget) => void;
  },
) {
  const { item, headingId } = props;
  const q = item.q;
  const [selected, setSelected] = useState<number | null>(null);
  const [status, setStatus] = useState<Status>('answering');

  const focusQuestion = () => setTimeout(() => document.getElementById(headingId)?.focus(), 0);

  const finish = (outcome: Outcome) => {
    if (status !== 'answering') return;
    setStatus(outcome === 'blank' ? 'revealed' : 'checked');
    const letter = LETTERS[q.correct];
    props.announce(
      outcome === 'correct'
        ? `Risposta corretta: ${letter}.`
        : outcome === 'wrong'
          ? `Risposta errata. La risposta corretta è ${letter}.`
          : `Soluzione: la risposta corretta è ${letter}.`,
    );
    const now = Date.now();
    void recordAnswers([
      {
        qid: q.id,
        kind: q.kind,
        lesson: q.lesson,
        outcome,
        ms: now - item.startedAt,
        ts: now,
        mode: props.mode,
      },
    ]).catch(() => undefined);
    props.onAnswered?.(outcome, q);
  };

  const check = () => {
    if (selected === null) return;
    finish(selected === q.correct ? 'correct' : 'wrong');
  };

  const goNext = useCallback(() => {
    props.announce('');
    props.onNext();
    focusQuestion();
  }, [props.onNext]);

  const newData = () => {
    if (!props.onNewData) return;
    props.announce('Nuovi dati generati.');
    props.onNewData();
    focusQuestion();
  };

  // Stato più recente per i listener globali (gli effetti girano dopo il paint: niente closure vecchie).
  const live = useRef({ status, check, goNext });
  live.current = { status, check, goNext };

  // useLayoutEffect: il listener è attivo subito dopo il render (anche a pannello nascosto).
  useLayoutEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const el = e.target as HTMLElement | null;
      const tag = el?.tagName;
      if (tag === 'SELECT' || tag === 'TEXTAREA' || el?.isContentEditable) return;
      if (tag === 'INPUT' && (el as HTMLInputElement).type !== 'radio') return;
      if (document.querySelector('dialog[open]')) return;
      const k = e.key.toLowerCase();
      const idx = ['1', '2', '3', '4'].indexOf(k) >= 0 ? Number(k) - 1 : 'abcd'.indexOf(k);
      const l = live.current;
      if (idx >= 0 && k.length === 1 && l.status === 'answering') {
        e.preventDefault();
        setSelected(idx);
        return;
      }
      if (e.key === 'Enter' && tag !== 'BUTTON' && tag !== 'A' && tag !== 'SUMMARY') {
        e.preventDefault();
        if (l.status === 'answering') l.check();
        else l.goNext();
      }
    };
    const onCorrect = () => {
      if (document.querySelector('dialog[open]')) return;
      const l = live.current;
      if (l.status === 'answering') l.check();
      else l.goNext();
    };
    const onNav = (e: Event) => {
      if (document.querySelector('dialog[open]')) return;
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

  const done = status !== 'answering';
  const kind = kindById(q.kind);
  const theoryRef = theoryRefOf(q);
  const guide = q.generated ? guideOfKind(q.kind) : undefined;

  return (
    <article class="card-q" aria-labelledby={headingId}>
      <p class="q-meta small">
        <span class="badge">Lez. {q.lesson}</span> <span>{kind?.label}</span>{' '}
        <span class="badge">difficoltà {q.difficulty}</span>{' '}
        {q.generated && <span class="badge">dati generati</span>} {props.meta}
      </p>
      <QuestionView
        q={q}
        selected={selected}
        onSelect={(i) => status === 'answering' && setSelected(i)}
        checked={done}
        headingId={headingId}
      />

      {done && (
        <div
          class={`feedback ${status === 'checked' && selected === q.correct ? 'ok' : status === 'checked' ? 'ko' : 'partial'}`}
        >
          <p>
            <strong>
              {status === 'revealed'
                ? `Soluzione: ${LETTERS[q.correct]}`
                : selected === q.correct
                  ? 'Corretto! +2'
                  : `Errato (−1). Risposta corretta: ${LETTERS[q.correct]}`}
            </strong>
          </p>
          <Md src={q.explanation} />
          {q.sourceRef && <p class="muted small">Rif.: {q.sourceRef}</p>}
        </div>
      )}

      <div class="toolbar q-actions">
        {!done ? (
          <>
            <button type="button" class="btn primary" disabled={selected === null} onClick={check}>
              Correggi
            </button>
            <button type="button" class="btn" onClick={() => finish('blank')}>
              Mostra soluzione
            </button>
          </>
        ) : (
          <button type="button" class="btn primary" onClick={goNext}>
            {props.nextLabel ?? 'Prossima domanda'}
          </button>
        )}
        {q.generated && props.onNewData && (
          <button type="button" class="btn" onClick={newData}>
            Nuovi dati
          </button>
        )}
        {!done && props.skip !== false && (
          <button type="button" class="btn" onClick={goNext}>
            Salta
          </button>
        )}
        {theoryRef && (
          <button
            type="button"
            class="btn"
            aria-haspopup="dialog"
            onClick={() => props.openDrawer(targetOfRef(theoryRef))}
          >
            Teoria
          </button>
        )}
        {guide && (
          <button
            type="button"
            class="btn"
            aria-haspopup="dialog"
            onClick={() =>
              props.openDrawer({ doc: guideDocId(guide.guide.id), anchor: guide.anchor })
            }
          >
            Guida
          </button>
        )}
        <BookmarkButton q={q} />
      </div>
      <p class="hint">
        Tasti: <kbd>1</kbd>–<kbd>4</kbd> o <kbd>A</kbd>–<kbd>D</kbd> per scegliere, <kbd>Invio</kbd>{' '}
        per correggere e poi passare alla successiva. <span class="mono">{q.id}</span>
      </p>
    </article>
  );
}
