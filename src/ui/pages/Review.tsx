import { useEffect, useState } from 'preact/hooks';
import { BANK_LESSONS, loadBanks } from '../../../content/bank';
import { buildQuestion, type BankItem } from '../../engine/question';
import { newSeed } from '../../engine/rng';
import { score, type Outcome } from '../../engine/scoring';
import { generate, hasGenerator } from '../../generators';
import {
  boxCounts,
  dayIndex,
  dayToDate,
  dropCard,
  dueCards,
  LEITNER_DAYS,
  listCards,
  nextDueDay,
  type ReviewCard,
} from '../../storage/review';
import { Drill, type DrillItem } from '../components/Drill';
import { missingReviewLessons, shouldDropCard } from '../review';
import { href } from '../router';
import { showToast } from '../toast';

interface Session {
  queue: ReviewCard[];
  index: number;
  early: boolean;
  tally: Record<Outcome, number>;
}

export const formatDay = (day: number) =>
  dayToDate(day).toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' });

const EVERY = (d: number) => (d === 1 ? 'ogni giorno' : `ogni ${d} giorni`);

/** Quesito da mostrare per una carta (null se il quesito non esiste più). */
function materialize(card: ReviewCard, bankById: ReadonlyMap<string, BankItem>): DrillItem | null {
  if (card.id.startsWith('gen:')) {
    if (!hasGenerator(card.kind)) return null;
    return {
      q: generate(card.kind, newSeed(), card.difficulty),
      startedAt: Date.now(),
      genDifficulty: card.difficulty,
    };
  }
  const item = bankById.get(card.id);
  return item ? { q: buildQuestion(item, newSeed()), startedAt: Date.now() } : null;
}

export function Review() {
  const [cards, setCards] = useState<ReviewCard[] | null>(null);
  const [bankById, setBankById] = useState<Map<string, BankItem>>(() => new Map());
  const [loadedLessons, setLoadedLessons] = useState<Set<string>>(() => new Set());
  const [loadError, setLoadError] = useState<string | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [cur, setCur] = useState<DrillItem | null>(null);
  const [finished, setFinished] = useState<Session | null>(null);
  const [confirmDrop, setConfirmDrop] = useState(false);

  const reload = () =>
    listCards()
      .then(setCards)
      .catch(() => setCards([]));

  useEffect(() => {
    void reload();
  }, []);

  const today = dayIndex(Date.now());
  const due = cards ? dueCards(cards, today) : [];

  /** Mostra la carta `index` della coda, saltando (e rimuovendo) quelle non più valide. */
  const show = (s: Session, map: ReadonlyMap<string, BankItem>, loaded: ReadonlySet<string>) => {
    setConfirmDrop(false);
    let i = s.index;
    while (i < s.queue.length) {
      const card = s.queue[i]!;
      const item = materialize(card, map);
      if (item) {
        setSession({ ...s, index: i });
        setCur(item);
        return;
      }
      if (shouldDropCard(card, loaded, BANK_LESSONS, hasGenerator)) {
        void dropCard(card.id).catch(() => undefined);
      }
      i++;
    }
    stop({ ...s, index: s.queue.length });
  };

  const stop = (s: Session) => {
    setConfirmDrop(false);
    setFinished(s);
    setSession(null);
    setCur(null);
    void reload();
    setTimeout(() => document.getElementById('review-done')?.focus(), 0);
  };

  const start = async (early: boolean) => {
    if (!cards) return;
    const queue = early ? [...cards].sort((x, y) => x.box - y.box || x.due - y.due) : due;
    if (queue.length === 0) return;
    setConfirmDrop(false);
    setFinished(null);
    setLoadError(null);
    const missing = missingReviewLessons(queue, loadedLessons, BANK_LESSONS);
    let map = bankById;
    let loaded = loadedLessons;
    if (missing.length > 0) {
      try {
        const items = await loadBanks(missing);
        map = new Map(bankById);
        for (const x of items) map.set(x.id, x);
        loaded = new Set(loadedLessons);
        for (const l of missing) loaded.add(l);
        setBankById(map);
        setLoadedLessons(loaded);
      } catch {
        setLoadError(
          'Impossibile caricare i quesiti di ripasso. Controlla la connessione e riprova.',
        );
        return;
      }
    }
    show({ queue, index: 0, early, tally: { correct: 0, wrong: 0, blank: 0 } }, map, loaded);
  };

  const onAnswered = (o: Outcome) =>
    setSession((s) => (s ? { ...s, tally: { ...s.tally, [o]: s.tally[o] + 1 } } : s));

  const onNext = () => {
    if (session) show({ ...session, index: session.index + 1 }, bankById, loadedLessons);
  };

  const newData = () => {
    if (cur?.q.generated && cur.genDifficulty) {
      setCur({
        q: generate(cur.q.kind, newSeed(), cur.genDifficulty),
        startedAt: Date.now(),
        genDifficulty: cur.genDifficulty,
      });
    }
  };

  if (session && cur) {
    const last = session.index === session.queue.length - 1;
    return (
      <section class="training">
        <h1>Ripasso</h1>
        <p class="session-tally small" aria-label="Avanzamento del ripasso">
          Carta <strong>{session.index + 1}</strong> di <strong>{session.queue.length}</strong> ·{' '}
          {session.tally.correct} corrette · {session.tally.wrong} errate · {session.tally.blank}{' '}
          viste
          {session.early && ' · ripasso in anticipo'}
        </p>
        <Drill
          item={cur}
          mode="ripasso"
          headingId="review-q"
          onAnswered={onAnswered}
          onNext={onNext}
          onNewData={newData}
          nextLabel={last ? 'Termina il ripasso' : 'Prossima carta'}
          meta={<span class="badge">box {session.queue[session.index]!.box}</span>}
        />
        <p class="toolbar">
          <button type="button" class="btn" onClick={() => stop(session)}>
            Interrompi il ripasso
          </button>
          <button type="button" class="btn" onClick={() => setConfirmDrop(true)}>
            Rimuovi questa carta
          </button>
        </p>
        {confirmDrop && (
          <div class="notice" role="alertdialog" aria-labelledby="review-drop-t">
            <p id="review-drop-t">
              <strong>Rimuovere questa carta dal ripasso?</strong> Non verrà più riproposta finché
              non commetti un nuovo errore su questa domanda.
            </p>
            <p class="toolbar">
              <button
                type="button"
                class="btn danger"
                onClick={() => {
                  const id = session.queue[session.index]!.id;
                  void dropCard(id)
                    .then(() => {
                      setConfirmDrop(false);
                      showToast('Carta rimossa dal ripasso');
                      show({ ...session, index: session.index + 1 }, bankById, loadedLessons);
                    })
                    .catch(() => showToast('Impossibile rimuovere la carta'));
                }}
              >
                Sì, rimuovi
              </button>
              <button type="button" class="btn" onClick={() => setConfirmDrop(false)}>
                Annulla
              </button>
            </p>
          </div>
        )}
      </section>
    );
  }

  const counts = cards ? boxCounts(cards) : [0, 0, 0, 0];
  const nextDay = cards ? nextDueDay(cards, today) : null;

  return (
    <section class="review">
      <h1>Ripasso spaziato</h1>
      <p class="lead">
        Le domande sbagliate o viste con «Mostra soluzione» entrano nel box 1 e tornano il giorno
        dopo. Ogni risposta corretta le sposta nel box successivo (1 → 3 → 7 → 14 giorni); dopo il
        box 4 sono imparate. Un errore le riporta al box 1. Gli esercizi tornano con dati nuovi.
      </p>

      {loadError && (
        <p class="notice error" role="alert">
          {loadError}
        </p>
      )}

      {finished && (
        <div class="notice" role="status" id="review-done" tabIndex={-1}>
          <p>
            <strong>Ripasso concluso.</strong> {finished.tally.correct} corrette,{' '}
            {finished.tally.wrong} errate, {finished.tally.blank} viste su{' '}
            {finished.tally.correct + finished.tally.wrong + finished.tally.blank} (punteggio{' '}
            {score(finished.tally.correct, finished.tally.wrong)}).
          </p>
        </div>
      )}

      {!cards ? (
        <p class="muted">Caricamento…</p>
      ) : cards.length === 0 ? (
        <p class="notice">
          Nessuna carta da ripassare. Gli errori in <a href={href('allenamento')}>Allenamento</a>,
          Sprint e Simulazione compariranno qui il giorno dopo.
        </p>
      ) : (
        <>
          <ul class="leitner-boxes" aria-label="Carte per box">
            {counts.map((n, i) => (
              <li key={i} class="stat-tile">
                <span class="stat-label">
                  Box {i + 1} · {EVERY(LEITNER_DAYS[i]!)}
                </span>
                <strong class="stat-value">{n}</strong>
              </li>
            ))}
          </ul>
          <p>
            {due.length > 0 ? (
              <>
                Oggi hai <strong>{due.length}</strong> {due.length === 1 ? 'carta' : 'carte'} da
                ripassare.
              </>
            ) : (
              <>
                Niente da ripassare oggi.
                {nextDay !== null && <> Prossimo ripasso: {formatDay(nextDay)}.</>}
              </>
            )}
          </p>
          <p class="toolbar">
            {due.length > 0 && (
              <button type="button" class="btn primary" onClick={() => void start(false)}>
                Inizia il ripasso ({due.length})
              </button>
            )}
            <button type="button" class="btn" onClick={() => void start(true)}>
              Ripassa tutto in anticipo ({cards.length})
            </button>
          </p>
          <p class="hint">
            In anticipo le risposte corrette non fanno avanzare le carte (si rispettano gli
            intervalli), quelle errate le riportano al box 1.
          </p>
        </>
      )}
    </section>
  );
}
