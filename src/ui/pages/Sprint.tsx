import { useEffect, useState } from 'preact/hooks';
import { BANK_LESSONS, loadBanks } from '../../../content/bank';
import { kindById } from '../../../content/kinds';
import { buildQuestion } from '../../engine/question';
import { newSeed, rng } from '../../engine/rng';
import { score, type Outcome } from '../../engine/scoring';
import { generate, hasGenerator } from '../../generators';
import { listAttempts } from '../../storage/attempts';
import { Drill, type DrillItem } from '../components/Drill';
import { href } from '../router';
import { sprintKinds, sprintPlan, type SprintKinds } from '../sprint';
import { availableKinds, ALL, type Pick } from '../training';

const AV = { bankLessons: BANK_LESSONS, hasGenerator };

interface State {
  info: SprintKinds;
  plan: Pick[];
  index: number;
  tally: Record<Outcome, number>;
}

function toItem(p: Pick): DrillItem {
  if (p.type === 'gen') {
    return {
      q: generate(p.kind, newSeed(), p.difficulty),
      startedAt: Date.now(),
      genDifficulty: p.difficulty,
    };
  }
  return { q: buildQuestion(p.item, newSeed()), startedAt: Date.now() };
}

/** Sprint lampo (`#/allenamento/sprint`): 10 domande sulle tipologie più deboli. */
export function Sprint() {
  const [state, setState] = useState<State | null>(null);
  const [cur, setCur] = useState<DrillItem | null>(null);
  const [done, setDone] = useState(false);
  const [error, setError] = useState(false);
  const [round, setRound] = useState(0);

  useEffect(() => {
    let alive = true;
    setState(null);
    setCur(null);
    setDone(false);
    void (async () => {
      try {
        const r = rng(newSeed());
        const available = availableKinds(ALL, AV).map((k) => k.id);
        const info = sprintKinds(await listAttempts().catch(() => []), available, r);
        const lessons = [
          ...new Set(
            info.kinds
              .filter((k) => !hasGenerator(k))
              .map((k) => kindById(k)?.lesson ?? '')
              .filter((l) => BANK_LESSONS.includes(l)),
          ),
        ];
        const bank = lessons.length ? await loadBanks(lessons) : [];
        const plan = sprintPlan(info.kinds, bank, hasGenerator, r);
        if (!alive) return;
        if (plan.length === 0) throw new Error('vuoto');
        setState({ info, plan, index: 0, tally: { correct: 0, wrong: 0, blank: 0 } });
        setCur(toItem(plan[0]!));
      } catch {
        if (alive) setError(true);
      }
    })();
    return () => {
      alive = false;
    };
  }, [round]);

  const onNext = () => {
    if (!state) return;
    const i = state.index + 1;
    if (i >= state.plan.length) {
      setDone(true);
      setCur(null);
      setTimeout(() => document.getElementById('sprint-done')?.focus(), 0);
      return;
    }
    setState({ ...state, index: i });
    setCur(toItem(state.plan[i]!));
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

  if (error) {
    return (
      <section>
        <h1>Sprint lampo</h1>
        <p class="notice" role="alert">
          Impossibile preparare lo sprint. <a href={href('allenamento')}>Torna all’Allenamento</a>.
        </p>
      </section>
    );
  }
  if (!state) return <p class="muted">Preparazione dello sprint…</p>;

  const t = state.tally;
  const answered = t.correct + t.wrong + t.blank;
  const labels = state.info.kinds.map((k) => kindById(k)?.label ?? k);

  return (
    <section class="training">
      <h1>Sprint lampo</h1>
      <p class="small">
        {state.plan.length} domande su: <strong>{labels.join(' · ')}</strong>.{' '}
        <span class="muted">
          {state.info.fromData === 3
            ? 'Sono le tue 3 tipologie più deboli (almeno 5 risposte ciascuna).'
            : state.info.fromData > 0
              ? `${state.info.fromData} dalle tue tipologie più deboli, le altre scelte a caso (servono almeno 5 risposte per tipologia).`
              : 'Tipologie scelte a caso: rispondi ad almeno 5 domande per tipologia per sprint mirati.'}
        </span>
      </p>

      {done ? (
        <div class="notice" id="sprint-done" tabIndex={-1} role="status">
          <p>
            <strong>Sprint completato:</strong> {t.correct} corrette, {t.wrong} errate, {t.blank}{' '}
            viste su {answered} · punteggio <strong>{score(t.correct, t.wrong)}</strong> su{' '}
            {2 * state.plan.length}.
          </p>
          <p class="toolbar">
            <button type="button" class="btn primary" onClick={() => setRound((n) => n + 1)}>
              Nuovo sprint
            </button>
            <a class="btn" href={href('statistiche')}>
              Statistiche
            </a>
            <a class="btn" href={href('ripasso')}>
              Ripasso
            </a>
          </p>
        </div>
      ) : (
        <>
          <p class="session-tally small" aria-label="Avanzamento dello sprint">
            Domanda <strong>{state.index + 1}</strong> di <strong>{state.plan.length}</strong> ·{' '}
            {t.correct} corrette · {t.wrong} errate · {t.blank} viste
          </p>
          <Drill
            item={cur}
            mode="sprint"
            headingId="sprint-q"
            skip={false}
            onAnswered={(o) =>
              setState((s) => (s ? { ...s, tally: { ...s.tally, [o]: s.tally[o] + 1 } } : s))
            }
            onNext={onNext}
            onNewData={newData}
            nextLabel={state.index === state.plan.length - 1 ? 'Vedi il risultato' : undefined}
          />
        </>
      )}
    </section>
  );
}
