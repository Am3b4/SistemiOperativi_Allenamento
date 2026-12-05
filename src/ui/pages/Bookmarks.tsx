import { useEffect, useMemo, useState } from 'preact/hooks';
import { BANK_LESSONS, loadBanks } from '../../../content/bank';
import { kindById } from '../../../content/kinds';
import { LESSONS } from '../../../content/topics';
import { buildQuestion, type BankItem, type Question } from '../../engine/question';
import { newSeed, rng } from '../../engine/rng';
import { score, type Outcome } from '../../engine/scoring';
import { fromGenId, generate } from '../../generators';
import { useBookmarks, type Bookmark } from '../bookmarks';
import { Drill, type DrillItem } from '../components/Drill';
import { href } from '../router';

const lessonOrder = (id: string) => {
  const i = LESSONS.findIndex((l) => l.id === id);
  return i < 0 ? 999 : i;
};
const lessonTitle = (id: string) => LESSONS.find((l) => l.id === id)?.title ?? '';

/** Anteprima testuale dello stem (senza tabelle, codice e markup). */
export function stemPreview(stem: string, max = 140): string {
  const text = stem
    .replace(/```[\s\S]*?```/g, ' ')
    .split('\n')
    .filter((l) => !l.trim().startsWith('|'))
    .join(' ')
    .replace(/<[^>]+>/g, '')
    .replace(/[`*_#>]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
}

/** Quesito di un preferito: i generati si rigenerano identici dall'id. */
function questionOf(b: Bookmark, bankById: ReadonlyMap<string, BankItem>, seed: number) {
  if (b.id.startsWith('gen:')) return fromGenId(b.id);
  const item = bankById.get(b.id);
  return item ? buildQuestion(item, seed) : null;
}

interface Session {
  queue: Bookmark[];
  index: number;
  tally: Record<Outcome, number>;
}

export function Bookmarks() {
  const [list, , remove] = useBookmarks();
  const [bankById, setBankById] = useState<Map<string, BankItem> | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [cur, setCur] = useState<DrillItem | null>(null);
  const [result, setResult] = useState<Session | null>(null);

  const lessons = useMemo(
    () => [...new Set(list.map((b) => b.lesson))].filter((l) => BANK_LESSONS.includes(l)).sort(),
    [list],
  );
  const lessonsKey = lessons.join(',');

  useEffect(() => {
    let alive = true;
    loadBanks(lessons)
      .then((items) => alive && setBankById(new Map(items.map((x) => [x.id, x]))))
      .catch(() => alive && setBankById(new Map()));
    return () => {
      alive = false;
    };
  }, [lessonsKey]);

  const previews = useMemo(() => {
    const out = new Map<string, Question | null>();
    if (bankById) for (const b of list) out.set(b.id, questionOf(b, bankById, 0));
    return out;
  }, [list, bankById]);

  const groups = useMemo(() => {
    const m = new Map<string, Bookmark[]>();
    for (const b of list) m.set(b.lesson, [...(m.get(b.lesson) ?? []), b]);
    return [...m].sort(([a], [b]) => lessonOrder(a) - lessonOrder(b));
  }, [list]);

  const show = (s: Session) => {
    if (!bankById) return;
    let i = s.index;
    while (i < s.queue.length) {
      const q = questionOf(s.queue[i]!, bankById, newSeed());
      if (q) {
        setSession({ ...s, index: i });
        setCur({ q, startedAt: Date.now(), genDifficulty: q.generated ? q.difficulty : undefined });
        return;
      }
      i++;
    }
    setResult(s);
    setSession(null);
    setCur(null);
    setTimeout(() => document.getElementById('bm-done')?.focus(), 0);
  };

  const start = () => {
    const usable = list.filter((b) => previews.get(b.id));
    if (usable.length === 0) return;
    setResult(null);
    show({
      queue: rng(newSeed()).shuffle(usable),
      index: 0,
      tally: { correct: 0, wrong: 0, blank: 0 },
    });
  };

  if (session && cur) {
    const last = session.index === session.queue.length - 1;
    return (
      <section class="training">
        <h1>Allenamento sui preferiti</h1>
        <p class="session-tally small" aria-label="Avanzamento">
          Domanda <strong>{session.index + 1}</strong> di <strong>{session.queue.length}</strong> ·{' '}
          {session.tally.correct} corrette · {session.tally.wrong} errate · {session.tally.blank}{' '}
          viste
        </p>
        <Drill
          item={cur}
          mode="allenamento"
          headingId="bm-q"
          onAnswered={(o) =>
            setSession((s) => (s ? { ...s, tally: { ...s.tally, [o]: s.tally[o] + 1 } } : s))
          }
          onNext={() => show({ ...session, index: session.index + 1 })}
          onNewData={() =>
            cur.q.generated &&
            setCur({
              q: generate(cur.q.kind, newSeed(), cur.genDifficulty ?? cur.q.difficulty),
              startedAt: Date.now(),
              genDifficulty: cur.genDifficulty,
            })
          }
          nextLabel={last ? 'Termina' : undefined}
        />
        <p class="toolbar">
          <button type="button" class="btn" onClick={() => show({ ...session, index: Infinity })}>
            Interrompi
          </button>
        </p>
      </section>
    );
  }

  return (
    <section class="bookmarks">
      <h1 id="bm-h" tabIndex={-1}>
        Preferiti
      </h1>
      <p class="lead">
        Salva con <strong>☆ Preferito</strong> qualsiasi domanda (Allenamento, Ripasso, Sprint,
        Simulazione) per rivederla prima dell’appello. Gli esercizi generati vengono salvati con i
        loro dati e tornano identici.
      </p>

      {result && (
        <div class="notice" id="bm-done" tabIndex={-1} role="status">
          <strong>Allenamento concluso:</strong> {result.tally.correct} corrette,{' '}
          {result.tally.wrong} errate, {result.tally.blank} viste (punteggio{' '}
          {score(result.tally.correct, result.tally.wrong)}).
        </div>
      )}

      {list.length === 0 ? (
        <p class="notice">
          Nessun preferito. Aggiungine dall’<a href={href('allenamento')}>Allenamento</a>.
        </p>
      ) : (
        <>
          <p class="toolbar">
            <button type="button" class="btn primary" disabled={!bankById} onClick={start}>
              Allenati sui preferiti ({list.length})
            </button>
          </p>
          {groups.map(([lesson, items]) => (
            <section key={lesson} aria-labelledby={`bm-l-${lesson}`}>
              <h2 id={`bm-l-${lesson}`}>
                Lez. {lesson} <span class="muted small">{lessonTitle(lesson)}</span>
              </h2>
              <ul class="bm-list">
                {items.map((b) => {
                  const q = previews.get(b.id);
                  return (
                    <li key={b.id} class="bm-item">
                      <div>
                        <span class="small">
                          {kindById(b.kind)?.label ?? b.kind}
                          {b.id.startsWith('gen:') && (
                            <>
                              {' '}
                              <span class="badge">dati generati</span>
                            </>
                          )}
                        </span>
                        <p class="bm-stem">
                          {!bankById
                            ? 'Caricamento…'
                            : q
                              ? stemPreview(q.stem)
                              : 'Quesito non più disponibile.'}
                        </p>
                        <span class="muted small">
                          Aggiunto il {new Date(b.ts).toLocaleDateString('it-IT')} ·{' '}
                          <span class="mono">{b.id}</span>
                        </span>
                      </div>
                      <button
                        type="button"
                        class="btn bm-remove"
                        data-id={b.id}
                        aria-label={`Rimuovi dai preferiti: ${q ? stemPreview(q.stem, 60) : b.id}`}
                        onClick={() => {
                          const all = [...document.querySelectorAll<HTMLElement>('.bm-remove')];
                          const i = all.findIndex((el) => el.dataset['id'] === b.id);
                          remove(b.id);
                          // Il focus passa al preferito successivo (o al titolo se non ne restano).
                          setTimeout(() => {
                            const rest = [...document.querySelectorAll<HTMLElement>('.bm-remove')];
                            (
                              rest[Math.min(i, rest.length - 1)] ?? document.getElementById('bm-h')
                            )?.focus();
                          }, 0);
                        }}
                      >
                        Rimuovi
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </>
      )}
    </section>
  );
}
