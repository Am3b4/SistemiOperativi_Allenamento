import { useCallback, useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { BANK_LESSONS, loadBank, loadBanks } from '../../../content/bank';
import { LESSONS } from '../../../content/topics';
import { buildQuestion, type BankItem, type Difficulty } from '../../engine/question';
import { newSeed, rng } from '../../engine/rng';
import { score, type Outcome } from '../../engine/scoring';
import { generate, hasGenerator } from '../../generators';
import { parseHash } from '../router';
import { Drill, type DrillItem } from '../components/Drill';
import { Sprint } from './Sprint';
import {
  ALL,
  DEFAULT_FILTER,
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
  return props.params[0] === 'sprint' ? <Sprint /> : <TrainingMain params={props.params} />;
}

function TrainingMain(props: { params: string[] }) {
  const [filter, setFilter] = useState<TrainingFilter>(() =>
    filterFromRoute(props.params, currentQuery()),
  );
  const hasActiveFilters =
    filter.lesson !== ALL ||
    filter.kinds.length > 0 ||
    filter.difficulty !== 0 ||
    filter.type !== 'tutti';
  const [filtersOpen, setFiltersOpen] = useState(
    () => hasActiveFilters || (typeof window === 'undefined' ? true : window.innerWidth > 780),
  );
  const [bank, setBank] = useState<BankItem[] | null>(null);
  const [cur, setCur] = useState<DrillItem | null>(null);
  const [tally, setTally] = useState<Record<Outcome, number>>({ correct: 0, wrong: 0, blank: 0 });
  const recent = useRef<string[]>([]);
  const picker = useRef(rng(newSeed()));

  // Navigazione esterna verso un altro #/allenamento/... ⇒ riallinea i filtri.
  useEffect(() => {
    const onHash = () => {
      const loc = parseHash(window.location.hash);
      if (loc.route === 'allenamento' && loc.params[0] !== 'sprint')
        setFilter(filterFromRoute(loc.params, currentQuery()));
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

  const newData = useCallback(() => {
    if (!cur?.q.generated) return;
    showGenerated(cur.q.kind, cur.genDifficulty ?? cur.q.difficulty);
  }, [cur, showGenerated]);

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

  const s = score(tally.correct, tally.wrong);
  const kindCheckboxes = (
    <div class="kind-list">
      {kinds.map((k) => (
        <label key={k.id} class="check">
          <input
            type="checkbox"
            checked={filter.kinds.includes(k.id)}
            onChange={() => toggleKind(k.id)}
          />
          <span>
            {k.label} <span class="badge">{k.mode === 'teoria' ? 'teoria' : 'esercizio'}</span>
            {filter.lesson === ALL && <span class="muted small"> · Lez. {k.lesson}</span>}
          </span>
        </label>
      ))}
    </div>
  );

  return (
    <section class="training">
      <h1>Allenamento</h1>
      <details
        class="filters"
        open={filtersOpen}
        onToggle={(e) => setFiltersOpen(e.currentTarget.open)}
      >
        <summary>Filtri {hasActiveFilters && <span class="badge">attivi</span>}</summary>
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
        {filter.lesson === ALL && filter.kinds.length === 0 ? (
          <details class="kind-details">
            <summary>Tipologie specifiche ({kinds.length}, opzionale)</summary>
            {kindCheckboxes}
          </details>
        ) : (
          <fieldset>
            <legend>Tipologie (nessuna selezione = tutte)</legend>
            {kindCheckboxes}
          </fieldset>
        )}
        <p class="toolbar">
          <button
            type="button"
            class="btn small"
            disabled={!hasActiveFilters}
            onClick={() => setFilter(DEFAULT_FILTER)}
          >
            Azzera filtri
          </button>
        </p>
      </details>

      <p class="session-tally small" aria-label="Riepilogo della sessione">
        Sessione: <strong>{tally.correct}</strong> corrette · <strong>{tally.wrong}</strong> errate
        · <strong>{tally.blank}</strong> viste · punteggio <strong>{s}</strong> (+2 / 0 / −1)
      </p>

      {!pool && <p class="muted">Caricamento dei quesiti…</p>}
      {pool && poolSize(pool) === 0 && (
        <p class="notice">
          Nessun quesito disponibile con questi filtri. Prova a cambiare difficoltà o tipologie.
        </p>
      )}

      <Drill
        item={cur}
        mode="allenamento"
        headingId="training-q"
        onAnswered={(o) => setTally((t) => ({ ...t, [o]: t[o] + 1 }))}
        onNext={next}
        onNewData={newData}
      />
    </section>
  );
}
