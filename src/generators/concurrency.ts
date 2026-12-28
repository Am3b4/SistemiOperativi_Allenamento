// Generatori della famiglia 'concurrency' (Lez. 3.1–3.5): interleaving, ticket lock, semafori,
// algoritmo del Banchiere e rilevamento del deadlock. Risposte e distrattori vengono dal motore
// `engine/concurrency`; i distrattori sono errori tipici con una nota ciascuno.

import {
  bankerRequest,
  detectDeadlock,
  finalValues,
  isSafeSequence,
  needMatrix,
  ragBlocked,
  minSchedule,
  ragCycleProcesses,
  runSchedule,
  runScheduleTrace,
  safety,
  semRun,
  ticketRun,
  type Mat,
  type RagGraph,
  type RequestOutcome,
  type SemModel,
  type SemOp,
  type TicketEvent,
  type Vec,
} from '../engine/concurrency';
import type { Difficulty, Distractors, Generator, Notes, QuestionData } from '../engine/question';
import type { Rng } from '../engine/rng';
import { mdTable, numericOptions, pickDistractors } from './util';

interface NumCand {
  v: number;
  note: string;
}
interface TxtCand {
  t: string;
  note: string;
}

const GENERIC_NUM = 'Valore vicino ma non ottenuto seguendo i passi uno per uno.';
const GENERIC_TXT = 'Non corrisponde all’esecuzione seguita passo per passo.';

function numOpts(
  answer: number,
  cands: NumCand[],
  r: Rng,
  opts: { step?: number } = {},
): { answer: string; distractors: Distractors; notes: Notes } {
  const o = numericOptions(
    answer,
    cands.map((c) => c.v),
    r,
    { decimals: 0, ...opts },
  );
  return {
    answer: o.answer,
    distractors: o.distractors,
    notes: o.values.map((v) => cands.find((c) => c.v === v)?.note ?? GENERIC_NUM) as Notes,
  };
}

function txtOpts(
  answer: string,
  cands: TxtCand[],
  fallbacks: string[],
  r: Rng,
): { answer: string; distractors: Distractors; notes: Notes } {
  const ds = pickDistractors(
    answer,
    cands.map((c) => c.t),
    fallbacks,
    r,
  );
  return {
    answer,
    distractors: ds,
    notes: ds.map((d) => cands.find((c) => c.t === d)?.note ?? GENERIC_TXT) as Notes,
  };
}

const tn = (t: number) => `T${t}`;
const pn = (i: number) => `P${i + 1}`;
const RES = ['A', 'B', 'C', 'D'];
const vec = (v: Vec) => `(${v.join(', ')})`;

function setText(xs: number[], name: (i: number) => string, none: string): string {
  return xs.length === 0 ? none : `{${xs.map(name).join(', ')}}`;
}

/** Tutti i sottoinsiemi non vuoti di {0..n-1} come testo, usati come riempitivi. */
function subsetFallbacks(n: number, name: (i: number) => string): string[] {
  return Array.from({ length: 2 ** n - 1 }, (_, k) =>
    setText(
      Array.from({ length: n }, (_, i) => i).filter((i) => (k + 1) & (1 << i)),
      name,
      '',
    ),
  );
}

// --- thr.interleaving (3.1) ------------------------------------------------------------------

const INSTR = ['r = counter', 'r = r + 1', 'counter = r'];

function thrIntro(v0: number, n: number, k: number): string {
  return (
    `La variabile condivisa \`counter\` vale inizialmente ${v0}. ${n} thread eseguono ciascuno, senza alcuna sincronizzazione, il codice:\n\n` +
    '```c\n' +
    `for (int i = 0; i < ${k}; i++)\n    counter++;\n` +
    '```\n\n' +
    'Ogni `counter++` è compilato in tre istruzioni: load nel registro privato `r` del thread (`r = counter`), add (`r = r + 1`) e store (`counter = r`). ' +
    "Lo scheduler può passare da un thread all'altro dopo qualsiasi istruzione."
  );
}

function genSchedule(r: Rng, ks: number[]): number[] {
  const left = ks.map((k) => k * 3);
  const out: number[] = [];
  while (left.some((x) => x > 0)) {
    const live = left.flatMap((x, t) => (x > 0 ? [t] : []));
    const t = r.pick(live);
    const burst = Math.min(left[t]!, r.int(1, 3));
    for (let i = 0; i < burst; i++) out.push(t);
    left[t]! -= burst;
  }
  return out;
}

function genThrTrace(r: Rng, d: Difficulty, v0: number): QuestionData {
  const n = d === 3 ? 2 : r.pick([2, 3]);
  const k = d === 3 ? 2 : 1;
  const ks = Array<number>(n).fill(k);
  const sched = genSchedule(r, ks);
  const tr = runScheduleTrace(v0, ks, sched);
  const ops = new Array<number>(n).fill(0);
  const rows = sched.map((t, i) => {
    const op = ops[t]! % 3;
    ops[t]!++;
    return [i + 1, tn(t + 1), `\`${INSTR[op]}\``];
  });
  const stem =
    `${thrIntro(v0, n, k)}\n\nIn una particolare esecuzione le istruzioni vengono eseguite nell'ordine seguente.\n\n` +
    `${mdTable(['Passo', 'Thread', 'Istruzione'], rows)}\n\nQuanto vale \`counter\` al termine dell'esecuzione?`;
  const final = tr.final;
  const o = numOpts(
    final,
    [
      {
        v: v0 + n * k,
        note: 'Hai ignorato il lost update: con questo ordine alcuni store sovrascrivono incrementi altrui.',
      },
      { v: final + 1, note: 'Hai contato un incremento perso come se fosse stato applicato.' },
      {
        v: final - 1,
        note: 'Hai perso un incremento in più rispetto a quelli realmente sovrascritti.',
      },
      { v: v0 + k, note: 'Hai considerato solo gli incrementi di un singolo thread.' },
    ].filter((c) => c.v >= v0),
    r,
    { step: 1 },
  );
  const log = sched
    .map((t, i) => {
      const op = (rows[i]![2] as string).replace(/`/g, '');
      const eff =
        i < sched.length && /^counter =/.test(op)
          ? ` ⇒ counter = ${tr.mems[i]}`
          : ` ⇒ r(${tn(t + 1)}) = ${tr.regs[i]}`;
      return `${i + 1}. ${tn(t + 1)}: ${op}${eff}`;
    })
    .join('\n');
  return {
    difficulty: d,
    stem,
    ...o,
    explanation: `Si segue l'esecuzione passo per passo (r è privato di ogni thread):\n\n${log}\n\nValore finale: ${final}. Un incremento si perde quando un thread legge \`counter\` prima dello store di un altro.`,
    sourceRef: 'Lez. 3.1',
  };
}

function genThr(r: Rng, d: Difficulty): QuestionData {
  const v0 = d === 1 ? r.int(0, 5) : r.int(0, 20);
  const traceP = d === 1 ? 0.35 : d === 2 ? 0.3 : 0.4;
  if (r.chance(traceP)) return genThrTrace(r, d, v0);
  const cfg =
    d === 1
      ? { n: 2, k: r.int(1, 2) }
      : d === 2
        ? r.pick([
            { n: 2, k: r.int(2, 4) },
            { n: 3, k: r.int(1, 2) },
          ])
        : r.pick([
            { n: 3, k: 2 },
            { n: 2, k: r.int(3, 4) },
          ]);
  const { n, k } = cfg;
  const ks = Array<number>(n).fill(k);
  const vals = finalValues(v0, ks);
  const lo = vals[0]!;
  const hi = vals[vals.length - 1]!;
  const types =
    d === 1
      ? ['max', 'min', 'notposs', 'count']
      : d === 2
        ? ['max', 'min', 'notposs', 'count', 'count']
        : ['min', 'notposs', 'count', 'notposs'];
  let type = r.pick(types);
  if (type === 'notposs' && vals.length < 4) type = 'max';
  const intro = thrIntro(v0, n, k);
  const ms = minSchedule(n, k);
  const minOk = runSchedule(v0, ks, ms) === lo;
  const T = (i: number) => tn(i + 1);
  const rest =
    n > 2
      ? ` ${Array.from({ length: n - 2 }, (_, i) => T(i + 2)).join(', ')} completa${n > 3 ? 'no' : ''} tutti i suoi incrementi;`
      : '';
  const minWhy =
    k === 1
      ? `Con un solo incremento per thread il minimo è ${lo}: tutti i thread eseguono la load leggendo ${v0}, poi ciascuno scrive ${v0 + 1}.`
      : !minOk
        ? `Il minimo è ${lo}.`
        : `Il minimo è ${lo} = ${v0} + 2. Interleaving: ${T(0)} esegue la load (legge ${v0}) e si ferma;${rest} ${T(1)} completa ${k - 1 === 1 ? '1 incremento' : `${k - 1} incrementi`}; ${T(0)} esegue add e store (counter = ${v0 + 1}) cancellando tutti i progressi precedenti; ${T(1)} esegue la load (legge ${v0 + 1}); ${T(0)} completa ${k - 1 === 1 ? 'il suo ultimo incremento' : `i suoi ultimi ${k - 1} incrementi`} (counter = ${v0 + k}); ${T(1)} esegue add e store: counter = ${v0 + 2}. Ogni valore tra ${lo} e ${hi} è raggiungibile (ricerca esaustiva degli interleaving).`;
  const why = `Esecuzione seriale: nessun incremento si perde, quindi il massimo è ${v0} + ${n}·${k} = ${hi}. ${minWhy}`;
  const base = { difficulty: d, sourceRef: 'Lez. 3.1' } as const;
  if (type === 'max') {
    const o = numOpts(
      hi,
      [
        { v: hi + 1, note: 'Il contatore non può superare v0 più il numero totale di incrementi.' },
        { v: v0 + k, note: 'Hai contato solo gli incrementi di un thread.' },
        {
          v: hi - 1,
          note: "Il massimo si ottiene con un'esecuzione seriale, senza incrementi persi.",
        },
        { v: lo, note: 'Questo è il valore minimo, non il massimo.' },
      ],
      r,
      { step: 1 },
    );
    return {
      ...base,
      stem: `${intro}\n\nQual è il **valore massimo** che \`counter\` può assumere al termine?`,
      ...o,
      explanation: why,
    };
  }
  if (type === 'min') {
    const o = numOpts(
      lo,
      [
        {
          v: v0 + 1,
          note: "Con più di un incremento per thread non si arriva a un solo incremento effettivo: l'ultimo thread a fare store riparte da un valore già aggiornato.",
        },
        {
          v: v0 + k,
          note: 'Hai supposto che sopravvivano solo gli incrementi di un thread: è troppo ottimistico (o pessimistico) rispetto agli interleaving reali.',
        },
        { v: v0, note: 'Almeno un incremento viene sempre applicato: il valore finale supera v0.' },
        { v: hi, note: 'Questo è il massimo (nessun lost update).' },
      ],
      r,
      { step: 1 },
    );
    return {
      ...base,
      stem: `${intro}\n\nQual è il **valore minimo** che \`counter\` può assumere al termine?`,
      ...o,
      explanation: why,
    };
  }
  if (type === 'count') {
    const o = numOpts(
      vals.length,
      [
        {
          v: n * k,
          note: 'Hai contato un valore per ogni incremento; i valori possibili sono compresi tra minimo e massimo.',
        },
        { v: vals.length + 1, note: 'Hai incluso anche v0 oppure un valore oltre il massimo.' },
        { v: vals.length - 1, note: 'Hai escluso uno degli estremi.' },
        { v: hi, note: 'Hai confuso il massimo valore con il numero di valori distinti.' },
      ].filter((c) => c.v > 0),
      r,
      { step: 1 },
    );
    return {
      ...base,
      stem: `${intro}\n\nQuanti valori **distinti** può avere \`counter\` al termine, al variare degli interleaving?`,
      ...o,
      explanation: `${why}\n\nI valori possibili sono ${vals.join(', ')}: ${vals.length} valori.`,
    };
  }
  // notposs: la risposta è un valore irraggiungibile, i distrattori sono valori raggiungibili
  const impossible = [v0, hi + 1, hi + 2, ...(k > 1 ? [v0 + 1] : [])];
  const ans = r.pick(impossible);
  const reach = r.shuffle(vals).slice(0, 4);
  const reasons = (v: number) =>
    v === v0
      ? 'almeno un incremento viene sempre applicato'
      : v > hi
        ? `supera il massimo ${hi}`
        : `è inferiore al minimo ${lo}`;
  return {
    ...base,
    stem: `${intro}\n\nQuale dei seguenti valori **non** può essere il valore finale di \`counter\`?`,
    answer: String(ans),
    distractors: reach.map(String) as Distractors,
    notes: reach.map(
      () => 'Esiste un interleaving che produce questo valore: rientra tra i valori possibili.',
    ) as Notes,
    explanation: `${why}\n\nValori possibili: ${vals.join(', ')}. ${ans} è impossibile perché ${reasons(ans)}.`,
  };
}

// --- lock.ticket (3.2) -----------------------------------------------------------------------

function ticketCode(): string {
  return (
    '```c\n' +
    'void lock()   { myturn = FAA(&ticket);   // restituisce il valore precedente e incrementa\n' +
    '                while (turn != myturn) ; // attesa attiva\n' +
    '              }\n' +
    'void unlock() { turn = turn + 1; }\n' +
    '```'
  );
}

function genTicket(r: Rng, d: Difficulty): QuestionData {
  const n = d === 1 ? 3 : r.int(3, 4);
  const len = d === 1 ? r.int(4, 5) : d === 2 ? r.int(6, 7) : r.int(8, 10);
  const t0 = d === 1 ? 0 : r.int(0, 7);
  let events: TicketEvent[] = [];
  for (let attempt = 0; attempt < 100; attempt++) {
    events = [];
    let sawWait = false;
    for (let i = 0; i < len; i++) {
      const cur = ticketRun(events, t0, t0);
      if (cur.waiting.length > 0) sawWait = true;
      const idle = Array.from({ length: n }, (_, t) => t + 1).filter((t) => !cur.myturn.has(t));
      let doLock: boolean;
      if (cur.holder === null) doLock = true;
      else if (idle.length === 0) doLock = false;
      else doLock = r.chance(0.55);
      if (doLock) events.push({ thread: r.pick(idle), op: 'lock' });
      else events.push({ thread: cur.holder!, op: 'unlock' });
    }
    if (ticketRun(events, t0, t0).waiting.length > 0) sawWait = true;
    const lockers = new Set(events.filter((e) => e.op === 'lock').map((e) => e.thread));
    if (lockers.size >= 2 && sawWait) break;
  }
  const res = ticketRun(events, t0, t0);
  const locks = events.filter((e) => e.op === 'lock').length;
  const unlocks = events.length - locks;
  const list = events.map((e, i) => `${i + 1}. ${tn(e.thread)} chiama \`${e.op}()\``).join('\n');
  const stem =
    `Un ticket lock è realizzato con il codice seguente (\`FAA\` = fetch-and-add atomico; \`myturn\` è una variabile locale di ogni thread).\n\n${ticketCode()}\n\n` +
    `Inizialmente \`ticket\` = ${t0} e \`turn\` = ${t0} (lock libero). ${n} thread (${Array.from({ length: n }, (_, t) => tn(t + 1)).join(', ')}) eseguono, nell'ordine, le chiamate seguenti (un thread in attesa resta nel ciclo \`while\` finché non tocca a lui; un thread chiama \`unlock()\` solo se detiene il lock):\n\n${list}\n\n`;
  const names = Array.from({ length: n }, (_, t) => tn(t + 1));
  const ticketLog = [...res.myturn.entries()].map(([t, m]) => `myturn(${tn(t)}) = ${m}`).join(', ');
  const summary = `Dopo la trace: ticket = ${res.ticket} (${t0} + ${locks} lock), turn = ${res.turn} (${t0} + ${unlocks} unlock); ${
    res.holder === null ? 'il lock è libero' : `detiene il lock ${tn(res.holder)}`
  }; in attesa: ${res.waiting.length === 0 ? 'nessuno' : res.waiting.map(tn).join(', ')}. Ticket correnti: ${ticketLog || 'nessuno'}.`;
  const base = { difficulty: d, sourceRef: 'Lez. 3.2' } as const;

  const typeList = ['holder', 'ticket', 'turn', 'waiting', 'order', 'myturn'];
  let type = r.pick(typeList);
  if (type === 'order' && res.acquired.length < 3) type = 'ticket';
  if (type === 'myturn' && res.myturn.size === 0) type = 'turn';

  if (type === 'holder') {
    const ans = res.holder === null ? 'nessuno' : tn(res.holder);
    const lastLocker = [...events].reverse().find((e) => e.op === 'lock')!.thread;
    const cands: TxtCand[] = [
      {
        t: tn(lastLocker),
        note: "È l'ultimo thread ad aver chiamato lock(), ma il lock è assegnato in ordine di ticket (FIFO).",
      },
      ...(res.waiting.length > 0
        ? [
            {
              t: tn(res.waiting[res.waiting.length - 1]!),
              note: "Questo thread ha il ticket più alto: è l'ultimo della fila, non il primo.",
            },
          ]
        : []),
      {
        t: 'nessuno',
        note: "Il lock è libero solo se turn == ticket; qui c'è un thread con myturn == turn.",
      },
    ];
    if (names.length < 4)
      cands.push({
        t: `${names[0]} e ${names[1]} insieme`,
        note: 'Il ticket lock dà mutua esclusione: un solo thread alla volta ha myturn == turn.',
      });
    const o = txtOpts(ans, cands, [...names, 'nessuno'], r);
    return {
      ...base,
      stem: `${stem}Quale thread detiene il lock al termine della trace?`,
      ...o,
      explanation: summary,
    };
  }
  if (type === 'ticket') {
    const o = numOpts(
      res.ticket,
      [
        { v: res.turn, note: 'turn conta gli unlock, ticket conta i lock.' },
        {
          v: res.ticket + 1,
          note: 'ticket vale il valore iniziale più il numero di chiamate a lock().',
        },
        {
          v: t0 + res.myturn.size,
          note: 'Hai contato i thread ancora attivi invece di tutte le chiamate a lock().',
        },
        { v: res.ticket - 1, note: 'Hai escluso una chiamata a lock().' },
      ],
      r,
      { step: 1 },
    );
    return {
      ...base,
      stem: `${stem}Quanto vale \`ticket\` al termine della trace?`,
      ...o,
      explanation: summary,
    };
  }
  if (type === 'turn') {
    const o = numOpts(
      res.turn,
      [
        { v: res.ticket, note: 'ticket conta i lock, turn conta gli unlock.' },
        { v: res.turn + 1, note: 'turn aumenta solo a ogni unlock().' },
        { v: unlocks, note: 'Hai dimenticato il valore iniziale di turn.' },
        { v: res.turn - 1, note: 'Hai escluso un unlock().' },
      ].filter((c) => c.v >= 0),
      r,
      { step: 1 },
    );
    return {
      ...base,
      stem: `${stem}Quanto vale \`turn\` al termine della trace?`,
      ...o,
      explanation: summary,
    };
  }
  if (type === 'waiting') {
    const holderCount = res.holder === null ? 0 : 1;
    const o = numOpts(
      res.waiting.length,
      [
        {
          v: res.waiting.length + holderCount,
          note: 'Hai contato anche il thread che detiene il lock (ticket − turn).',
        },
        { v: res.waiting.length + 1, note: 'Hai contato un thread in più.' },
        { v: res.waiting.length - 1, note: 'Hai escluso un thread in attesa.' },
        { v: res.myturn.size + 1, note: 'Hai contato più thread di quelli realmente attivi.' },
      ].filter((c) => c.v >= 0),
      r,
      { step: 1 },
    );
    return {
      ...base,
      stem: `${stem}Quanti thread sono in attesa (in spin sul \`while\`) al termine della trace, escluso l'eventuale detentore del lock?`,
      ...o,
      explanation: `${summary} In attesa = thread con myturn ≠ turn.`,
    };
  }
  if (type === 'myturn') {
    const th = r.pick([...res.myturn.keys()]);
    const mine = res.myturn.get(th)!;
    const o = numOpts(
      mine,
      [
        {
          v: res.turn,
          note: 'turn è il ticket in servizio, non quello di questo thread (a meno che sia il detentore).',
        },
        { v: res.ticket, note: 'ticket è il prossimo da assegnare, non quello già ottenuto.' },
        { v: mine + 1, note: "FAA restituisce il valore prima dell'incremento." },
        { v: mine - 1, note: 'Hai contato un ticket in meno prima di questo thread.' },
      ].filter((c) => c.v >= 0),
      r,
      { step: 1 },
    );
    return {
      ...base,
      stem: `${stem}Al termine della trace, quanto vale \`myturn\` del thread ${tn(th)} (ancora nel lock o in attesa)?`,
      ...o,
      explanation: `${summary} myturn(${tn(th)}) è il valore di ticket restituito da FAA nella sua chiamata a lock().`,
    };
  }
  // order
  const acq = res.acquired;
  const ans = acq.map(tn).join(' → ');
  const rev = [...acq].reverse();
  const swap = [...acq];
  [swap[0], swap[1]] = [swap[1]!, swap[0]!];
  const others = names.filter((x) => !acq.map(tn).includes(x));
  const repl = acq.map((t, i) => (i === acq.length - 1 && others[0] ? others[0] : tn(t)));
  const o = txtOpts(
    ans,
    [
      {
        t: rev.map(tn).join(' → '),
        note: 'Il ticket lock è FIFO: si acquisisce in ordine di ticket, non in ordine inverso.',
      },
      {
        t: swap.map(tn).join(' → '),
        note: "Due thread scambiati: l'ordine è quello in cui hanno ottenuto il ticket.",
      },
    ],
    [
      repl.join(' → '),
      ...Array.from({ length: 6 }, () => r.shuffle(acq).map(tn).join(' → ')),
      `${acq.slice(0, -1).map(tn).join(' → ')}`,
      `${acq.slice(1).map(tn).join(' → ')}`,
      ...Array.from({ length: 10 }, () =>
        acq.map((t) => (r.chance(0.4) ? r.pick(names) : tn(t))).join(' → '),
      ),
    ],
    r,
  );
  return {
    ...base,
    stem: `${stem}In quale ordine i thread acquisiscono il lock (cioè ottengono \`myturn == turn\`) durante la trace? Considera solo le acquisizioni avvenute entro la fine della trace.`,
    ...o,
    explanation: `${summary} Ordine di acquisizione: ${ans} (FIFO per ticket).`,
  };
}

// --- sem.trace (3.4) -------------------------------------------------------------------------

function semModelText(model: SemModel): string {
  return model === 'posix'
    ? 'Semantica (POSIX): il valore del semaforo non è mai negativo. `sem_wait`: se il valore è > 0 lo decrementa e il thread prosegue, altrimenti il thread si blocca (il valore resta 0). `sem_post`: se ci sono thread bloccati ne sveglia uno, il più vecchio (FIFO), che completa la sua `sem_wait` senza che il valore cambi; altrimenti incrementa il valore.'
    : 'Semantica (modello di Dijkstra con valori negativi): `sem_wait` decrementa sempre il valore e blocca il thread se il nuovo valore è negativo; `sem_post` incrementa il valore e, se era negativo, sveglia il thread bloccato da più tempo (FIFO). Un valore −k indica k thread bloccati.';
}

function genSem(r: Rng, d: Difficulty): QuestionData {
  const model: SemModel = d === 3 && r.chance(0.25) ? 'dijkstra' : 'posix';
  const init = d === 1 ? r.int(0, 1) : r.chance(0.4) ? 0 : r.int(1, 2);
  const nThreads = 4;
  const len = d === 1 ? r.int(4, 5) : d === 2 ? r.int(6, 7) : r.int(8, 10);
  const ops: SemOp[] = [];
  for (let i = 0; i < len; i++) {
    const cur = semRun(init, ops, { model });
    const free = Array.from({ length: nThreads }, (_, t) => t + 1).filter(
      (t) => !cur.blocked.includes(t),
    );
    const wait = cur.blocked.length < nThreads - 1 && r.chance(init === 0 ? 0.6 : 0.5);
    ops.push({ thread: r.pick(free), op: wait ? 'wait' : 'post' });
  }
  const res = semRun(init, ops, { model });
  const other = semRun(init, ops, { model: model === 'posix' ? 'dijkstra' : 'posix' });
  const lifo = semRun(init, ops, { model, lifo: true, lenient: true });
  const alwaysInc = semRun(init, ops, { model, alwaysIncrement: true, lenient: true });
  const posts = ops.filter((o) => o.op === 'post').length;
  const waits = ops.length - posts;
  const list = ops.map((o, i) => `${i + 1}. ${tn(o.thread)}: \`sem_${o.op}(&s)\``).join('\n');
  const stem =
    `Un semaforo \`s\` è inizializzato a ${init}. ${semModelText(model)} I thread bloccati non eseguono altre operazioni finché non vengono svegliati.\n\n` +
    `Sequenza di operazioni (nell'ordine di esecuzione):\n\n${list}\n\n`;
  const effects = ops
    .map((o, i) => {
      const e = res.effects[i];
      return `${i + 1}. ${tn(o.thread)} ${o.op}${e === null ? '' : o.op === 'wait' ? ' → si blocca' : ` → sveglia ${tn(e!)}`}`;
    })
    .join('; ');
  const summary = `${effects}. Valore finale ${res.value}; bloccati: ${res.blocked.length === 0 ? 'nessuno' : res.blocked.map(tn).join(', ')}; svegliati in ordine: ${res.woken.length === 0 ? 'nessuno' : res.woken.map(tn).join(', ')}.`;
  const base = { difficulty: d, sourceRef: 'Lez. 3.4' } as const;

  const types = ['value', 'value', 'blocked', 'nblocked', 'woken', 'last'];
  let type = r.pick(types);
  if (type === 'woken' && res.woken.length < 2) type = 'last';
  if (type === 'last' && res.woken.length === 0) type = 'blocked';
  const names = Array.from({ length: nThreads }, (_, t) => tn(t + 1));
  const setT = (xs: number[]) => setText(xs, (t) => tn(t), 'nessuno');

  if (type === 'value') {
    const o = numOpts(
      res.value,
      [
        {
          v: other.value,
          note:
            model === 'posix'
              ? 'Hai applicato la semantica con valori negativi, ma qui il valore non scende sotto 0.'
              : 'Con la semantica di Dijkstra il valore scende sotto zero quando i thread si bloccano.',
        },
        ...(model === 'posix'
          ? [
              {
                v: alwaysInc.value,
                note: 'La post che sveglia un thread non incrementa il valore: il posto è "consegnato" al thread svegliato.',
              },
              {
                v: init + posts - waits,
                note: 'Hai sommato post e wait ignorando che un wait con valore 0 blocca senza decrementare.',
              },
            ]
          : [
              {
                v: Math.max(res.value, 0),
                note: 'Il valore può diventare negativo: −k indica k thread bloccati.',
              },
            ]),
        { v: res.value + 1, note: 'Hai sbagliato di uno il conteggio di wait/post.' },
      ],
      r,
      { step: 1 },
    );
    return {
      ...base,
      stem: `${stem}Quanto vale il valore del semaforo al termine della sequenza?`,
      ...o,
      explanation: summary,
    };
  }
  if (type === 'nblocked') {
    const o = numOpts(
      res.blocked.length,
      [
        {
          v: res.blocked.length + res.woken.length,
          note: 'Hai contato anche i thread poi svegliati da una post.',
        },
        { v: waits, note: 'Hai contato tutte le wait, anche quelle completate senza bloccarsi.' },
        {
          v: Math.max(0, waits - posts),
          note: "Wait − post non basta: dipende dal valore iniziale e dall'ordine delle operazioni.",
        },
        { v: res.blocked.length + 1, note: 'Hai contato un thread in più.' },
      ],
      r,
      { step: 1 },
    );
    return {
      ...base,
      stem: `${stem}Quanti thread sono bloccati sul semaforo al termine della sequenza?`,
      ...o,
      explanation: summary,
    };
  }
  if (type === 'blocked') {
    const ans = setT(res.blocked);
    const o = txtOpts(
      ans,
      [
        {
          t: setT(lifo.blocked),
          note: "La post sveglia il thread bloccato da più tempo (FIFO), non l'ultimo arrivato.",
        },
        {
          t: setT(res.woken),
          note: 'Questi sono i thread svegliati da una post, non quelli ancora bloccati.',
        },
        {
          t: setT([...res.blocked, ...res.woken].sort((a, b) => a - b)),
          note: 'Hai contato anche i thread già svegliati.',
        },
      ],
      [...names.map((x) => `{${x}}`), 'nessuno', ...subsetFallbacks(nThreads, (i) => tn(i + 1))],
      r,
    );
    return {
      ...base,
      stem: `${stem}Quali thread sono bloccati sul semaforo al termine della sequenza?`,
      ...o,
      explanation: summary,
    };
  }
  if (type === 'last') {
    const ans = tn(res.woken[res.woken.length - 1]!);
    const lastLifo = lifo.woken[lifo.woken.length - 1];
    const o = txtOpts(
      ans,
      [
        ...(lastLifo !== undefined
          ? [
              {
                t: tn(lastLifo),
                note: "Con l'ordine LIFO si sveglierebbe l'ultimo bloccato, ma la coda è FIFO.",
              },
            ]
          : []),
        ...(res.blocked.length > 0
          ? [
              {
                t: tn(res.blocked[0]!),
                note: 'Questo thread è ancora bloccato al termine della sequenza.',
              },
            ]
          : []),
      ],
      [...names, 'Nessuno: nessuna post risveglia un thread'],
      r,
    );
    return {
      ...base,
      stem: `${stem}Quale thread viene svegliato per ultimo (dall'ultima \`sem_post\` che risveglia qualcuno)?`,
      ...o,
      explanation: summary,
    };
  }
  // woken order
  const ans = res.woken.map(tn).join(' → ');
  const o = txtOpts(
    ans,
    [
      { t: lifo.woken.map(tn).join(' → '), note: 'Ordine LIFO: la coda del semaforo è FIFO.' },
      {
        t: [...res.woken].reverse().map(tn).join(' → '),
        note: "Ordine inverso: i thread si svegliano nell'ordine in cui si sono bloccati.",
      },
    ],
    [
      ...Array.from({ length: 6 }, () => r.shuffle(res.woken).map(tn).join(' → ')),
      res.woken.slice(1).map(tn).join(' → '),
      [...res.woken, ...res.blocked].map(tn).join(' → '),
      ...Array.from({ length: 10 }, () =>
        res.woken.map((t) => (r.chance(0.4) ? r.pick(names) : tn(t))).join(' → '),
      ),
      ...names.map((x) => [...res.woken.slice(0, -1).map(tn), x].join(' → ')),
      ...names.map((x) => [x, ...res.woken.slice(1).map(tn)].join(' → ')),
    ],
    r,
  );
  return {
    ...base,
    stem: `${stem}In quale ordine vengono svegliati i thread bloccati?`,
    ...o,
    explanation: summary,
  };
}

// --- dl.banchiere (3.5) ----------------------------------------------------------------------

interface BankState {
  alloc: Mat;
  max: Mat;
  avail: Vec;
}

function permutations(n: number): number[][] {
  const go = (xs: number[]): number[][] =>
    xs.length <= 1
      ? [xs]
      : xs.flatMap((x, i) => go([...xs.slice(0, i), ...xs.slice(i + 1)]).map((p) => [x, ...p]));
  return go(Array.from({ length: n }, (_, i) => i));
}

function genBankState(
  r: Rng,
  n: number,
  m: number,
  wantSafe: boolean,
  nonTrivial: boolean,
): BankState {
  for (let attempt = 0; attempt < 3000; attempt++) {
    const maxV = r.int(3, 4);
    const max = Array.from({ length: n }, () => Array.from({ length: m }, () => r.int(0, maxV)));
    const alloc = max.map((row) => row.map((x) => (r.chance(0.35) ? 0 : r.int(0, x))));
    const avail = Array.from({ length: m }, () => r.int(0, 2));
    const s = safety(alloc, max, avail);
    if (s.safe !== wantSafe) continue;
    if (needMatrix(max, alloc).every((row) => row.every((x) => x === 0))) continue;
    if (wantSafe) {
      const invalid = permutations(n).filter((p) => !isSafeSequence(alloc, max, avail, p)).length;
      if (invalid < 4) continue;
      if (nonTrivial && s.sequence.every((p, i) => p === i)) continue;
    } else if (s.stuck.length < 2) continue;
    return { alloc, max, avail };
  }
  throw new Error('Impossibile generare uno stato per il Banchiere');
}

function bankTable(st: BankState): string {
  const m = st.avail.length;
  const hdr = [
    'Proc.',
    ...RES.slice(0, m).map((x) => `Alloc ${x}`),
    ...RES.slice(0, m).map((x) => `Max ${x}`),
  ];
  const rows = st.alloc.map((a, i) => [pn(i), ...a, ...st.max[i]!]);
  return `${mdTable(hdr, rows)}\n\nAvailable = ${vec(st.avail)}.`;
}

const BANK_CONV =
  'Convenzioni: Need = Max − Allocation; per cercare una sequenza sicura si sceglie a ogni passo, tra i processi non ancora terminati con Need ≤ Work, quello di indice più basso; quando un processo termina restituisce tutta la sua Allocation (Work = Work + Allocation).';

function seqText(seq: number[]): string {
  return seq.map(pn).join(' → ');
}

function safetyExplanation(st: BankState): string {
  const need = needMatrix(st.max, st.alloc);
  const s = safety(st.alloc, st.max, st.avail);
  const steps = s.sequence
    .map(
      (p, i) =>
        `${pn(p)} (Need ${vec(need[p]!)} ≤ Work ${vec(s.works[i]!)}) → Work ${vec(s.works[i + 1]!)}`,
    )
    .join('; ');
  const need2 = `Need: ${need.map((row, i) => `${pn(i)} ${vec(row)}`).join(', ')}.`;
  return s.safe
    ? `${need2} Si parte da Work = Available = ${vec(st.avail)}: ${steps}. Tutti i processi terminano: stato sicuro, sequenza ${seqText(s.sequence)}.`
    : `${need2} Si parte da Work = Available = ${vec(st.avail)}${steps ? `: ${steps}` : ''}. Con Work = ${vec(s.works[s.works.length - 1]!)} nessuno tra ${s.stuck.map(pn).join(', ')} ha Need ≤ Work: stato non sicuro.`;
}

function invalidSeqCandidates(st: BankState, seq: number[], r: Rng): TxtCand[] {
  const n = st.alloc.length;
  const out: TxtCand[] = [];
  const add = (s: number[], note: string) => {
    if (s.length === n && !isSafeSequence(st.alloc, st.max, st.avail, s))
      out.push({ t: seqText(s), note });
  };
  add(
    Array.from({ length: n }, (_, i) => i),
    "L'ordine di indice non è una sequenza sicura: qualche processo non ha Need ≤ Work al suo turno.",
  );
  add(
    safety(st.alloc, st.max, st.avail, { useMax: true }).sequence,
    'Hai usato Max al posto di Need.',
  );
  add(
    safety(st.alloc, st.max, st.avail, { noRelease: true }).sequence,
    'Hai dimenticato di restituire le risorse dei processi terminati.',
  );
  add(
    [...seq].reverse(),
    "La sequenza inversa non è eseguibile: i processi si sbloccano in cascata nell'ordine giusto.",
  );
  for (const p of r.shuffle(permutations(n)))
    if (out.length < 12) add(p, 'Con questo ordine un processo ha Need > Work al suo turno.');
  return out;
}

function genBanker(r: Rng, d: Difficulty): QuestionData {
  const n = d === 1 ? 3 : d === 2 ? 4 : 5;
  const m = d === 1 ? 2 : d === 2 ? 3 : r.int(3, 4);
  const types =
    d === 1
      ? ['need', 'safe', 'safe']
      : d === 2
        ? ['safe', 'seq', 'request', 'need']
        : ['seq', 'request', 'request', 'safe'];
  const type = r.pick(types);
  const base = { difficulty: d, sourceRef: 'Lez. 3.5' } as const;
  const names = Array.from({ length: n }, (_, i) => pn(i));
  const intro = (st: BankState) =>
    `Sistema con ${n} processi (${names.join(', ')}) e ${m} tipi di risorsa (${RES.slice(0, m).join(', ')}). Stato corrente:\n\n${bankTable(st)}\n\n${BANK_CONV}\n\n`;

  if (type === 'need') {
    const st = genBankState(r, n, m, true, false);
    const need = needMatrix(st.max, st.alloc);
    const p = r.int(0, n - 1);
    const ans = vec(need[p]!);
    const perturb = (j: number, dlt: number) => need[p]!.map((x, k) => (k === j ? x + dlt : x));
    const o = txtOpts(
      ans,
      [
        { t: vec(st.max[p]!), note: 'Questo è Max, non Need: bisogna sottrarre Allocation.' },
        { t: vec(st.alloc[p]!), note: 'Questa è Allocation: Need = Max − Allocation.' },
        {
          t: vec(st.max[p]!.map((x, k) => x + st.alloc[p]![k]!)),
          note: 'Hai sommato Max e Allocation invece di sottrarre.',
        },
      ],
      Array.from({ length: m }, (_, j) => perturb(j, 1))
        .map(vec)
        .concat(
          Array.from({ length: m }, (_, j) => perturb(j, -1))
            .filter((v) => v.every((x) => x >= 0))
            .map(vec),
        )
        .concat(
          Array.from({ length: 10 }, () => vec(Array.from({ length: m }, () => r.int(0, 4)))),
        ),
      r,
    );
    return {
      ...base,
      stem: `${intro(st)}Qual è il vettore Need del processo ${pn(p)}?`,
      ...o,
      explanation: `Need(${pn(p)}) = Max − Allocation = ${vec(st.max[p]!)} − ${vec(st.alloc[p]!)} = ${ans}.`,
    };
  }
  if (type === 'safe') {
    const wantSafe = r.chance(0.5);
    const st = genBankState(r, n, m, wantSafe, d > 1);
    const s = safety(st.alloc, st.max, st.avail);
    if (wantSafe) {
      const ans = `Sì: ${seqText(s.sequence)}`;
      const cands: TxtCand[] = [
        {
          t: 'No, lo stato non è sicuro',
          note: 'Lo stato è sicuro: esiste una sequenza in cui ogni processo può terminare.',
        },
        ...invalidSeqCandidates(st, s.sequence, r).map((c) => ({ t: `Sì: ${c.t}`, note: c.note })),
      ];
      const o = txtOpts(ans, cands, [], r);
      return {
        ...base,
        stem: `${intro(st)}Lo stato è sicuro? Indica la risposta corretta (con la sequenza sicura ottenuta con la convenzione data).`,
        ...o,
        explanation: safetyExplanation(st),
      };
    }
    const ans = 'No, lo stato non è sicuro';
    const cands = invalidSeqCandidates(st, [], r).map((c) => ({ t: `Sì: ${c.t}`, note: c.note }));
    const o = txtOpts(ans, cands, [], r);
    return {
      ...base,
      stem: `${intro(st)}Lo stato è sicuro? Indica la risposta corretta (con la sequenza sicura ottenuta con la convenzione data).`,
      ...o,
      explanation: safetyExplanation(st),
    };
  }
  if (type === 'seq') {
    const st = genBankState(r, n, m, true, true);
    const s = safety(st.alloc, st.max, st.avail);
    const ans = seqText(s.sequence);
    const o = txtOpts(ans, invalidSeqCandidates(st, s.sequence, r), [], r);
    return {
      ...base,
      stem: `${intro(st)}Lo stato è sicuro. Quale sequenza sicura si ottiene applicando la convenzione data?`,
      ...o,
      explanation: safetyExplanation(st),
    };
  }
  // request
  const st = genBankState(r, n, m, true, false);
  const need = needMatrix(st.max, st.alloc);
  const found = new Map<RequestOutcome, { p: number; req: Vec }[]>();
  for (let p = 0; p < n; p++) {
    const hi = need[p]!.map((x, j) => Math.max(x, st.avail[j]!) + 1);
    const walk = (j: number, cur: number[]): void => {
      if (j === m) {
        if (cur.every((x) => x === 0)) return;
        const o = bankerRequest(st.alloc, st.max, st.avail, p, cur).outcome;
        const list = found.get(o) ?? [];
        list.push({ p, req: [...cur] });
        found.set(o, list);
        return;
      }
      for (let x = 0; x <= Math.min(hi[j]!, 3); x++) walk(j + 1, [...cur, x]);
    };
    walk(0, []);
  }
  const order = r.shuffle<RequestOutcome>(['granted', 'unsafe', 'exceeds-avail', 'exceeds-need']);
  const outcome = order.find((o) => (found.get(o)?.length ?? 0) > 0)!;
  const { p, req } = r.pick(found.get(outcome)!);
  const TEXT: Record<RequestOutcome, string> = {
    granted: 'Viene accolta: lo stato risultante è sicuro',
    'exceeds-need': 'È un errore: la richiesta supera il Need del processo',
    'exceeds-avail': 'Il processo deve attendere: la richiesta supera Available',
    unsafe: 'Non viene accolta: lo stato risultante non sarebbe sicuro',
  };
  const PARTIAL = 'Viene accolta in parte: subito le risorse libere, il resto più tardi';
  const NOTE = (w: RequestOutcome): string => {
    const act = outcome;
    switch (w) {
      case 'granted':
        return act === 'exceeds-need'
          ? 'Request supera il Need: è un errore (il processo eccede il massimo dichiarato) e si rifiuta subito.'
          : act === 'exceeds-avail'
            ? 'Request supera Available: le risorse non ci sono, quindi non si accoglie e nessuna allocazione provvisoria viene tentata.'
            : "Dopo l'allocazione provvisoria nessuna sequenza completa esiste: lo stato sarebbe non sicuro.";
      case 'unsafe':
        return act === 'granted'
          ? "Dopo l'allocazione provvisoria esiste una sequenza sicura: lo stato resta sicuro."
          : act === 'exceeds-need'
            ? 'Il test di sicurezza non si esegue: prima la richiesta supera già il Need (errore).'
            : 'Il test di sicurezza non si esegue: prima la richiesta supera già Available, quindi il processo attende senza allocazione provvisoria.';
      case 'exceeds-need':
        return act === 'exceeds-avail'
          ? 'Request ≤ Need: il problema è Available, non il massimo dichiarato.'
          : 'Request ≤ Need (Max − Allocation): il processo non supera il massimo dichiarato.';
      case 'exceeds-avail':
        return act === 'exceeds-need'
          ? 'Prima si controlla Request ≤ Need: superato, quindi è un errore e non una semplice attesa.'
          : 'Request ≤ Available: le risorse richieste ci sono.';
    }
  };
  const wrong = (['granted', 'exceeds-need', 'exceeds-avail', 'unsafe'] as RequestOutcome[]).filter(
    (o) => o !== outcome,
  );
  let expl = `Need(${pn(p)}) = ${vec(need[p]!)}, Available = ${vec(st.avail)}, Request = ${vec(req)}. `;
  if (outcome === 'exceeds-need')
    expl += 'Request > Need: il processo ha superato il suo massimo dichiarato.';
  else if (outcome === 'exceeds-avail')
    expl += 'Request ≤ Need ma Request > Available: il processo deve attendere.';
  else {
    const alloc2 = st.alloc.map((row, i) => (i === p ? row.map((x, j) => x + req[j]!) : row));
    const avail2 = st.avail.map((x, j) => x - req[j]!);
    expl += `Allocazione provvisoria: Available = ${vec(avail2)}. ${safetyExplanation({ alloc: alloc2, max: st.max, avail: avail2 })}`;
  }
  return {
    ...base,
    stem: `${intro(st)}Il processo ${pn(p)} richiede ${vec(req)}. Che cosa decide l'algoritmo del Banchiere?`,
    answer: TEXT[outcome],
    distractors: [...wrong.map((o) => TEXT[o]), PARTIAL] as Distractors,
    notes: [
      ...wrong.map((o) => NOTE(o)),
      'Una richiesta si accoglie per intero o per niente: il Banchiere non concede risorse a rate.',
    ] as unknown as Notes,
    explanation: expl,
  };
}

// --- dl.rilevamento (3.5) --------------------------------------------------------------------

const rn = (i: number) => `R${i + 1}`;

function genRag(
  r: Rng,
  n: number,
  m: number,
  wantCycle: boolean,
  extraWaiter: boolean,
  multi: boolean,
): RagGraph {
  for (let attempt = 0; attempt < 3000; attempt++) {
    const holder = Array.from({ length: m }, () => (r.chance(0.9) ? r.int(0, n - 1) : null));
    const requests = Array.from({ length: n }, (_, p) => {
      if (!r.chance(0.85)) return [] as number[];
      const held = holder.flatMap((h, k) => (h !== null && h !== p ? [k] : []));
      if (held.length === 0) return [];
      const first = r.pick(held);
      return multi && r.chance(0.3) ? [...new Set([first, r.pick(held)])] : [first];
    });
    const g = { holder, requests };
    const cyc = ragCycleProcesses(g);
    if (cyc.length > 0 !== wantCycle) continue;
    if (wantCycle && extraWaiter && ragBlocked(g).length === cyc.length) continue;
    if (wantCycle && cyc.length === n) continue;
    if (requests.every((x) => x.length === 0)) continue;
    return g;
  }
  throw new Error('Impossibile generare un grafo di allocazione');
}

function genRilevamento(r: Rng, d: Difficulty): QuestionData {
  const useGraph = d === 1 ? true : d === 2 ? r.chance(0.5) : r.chance(0.25);
  const base = { difficulty: d, sourceRef: 'Lez. 3.5' } as const;
  if (useGraph) {
    const n = d === 1 ? r.int(3, 4) : d === 2 ? r.int(4, 5) : 5;
    const m = d === 1 ? 3 : r.int(3, 4);
    const wantCycle = r.chance(0.7);
    const g = genRag(r, n, m, wantCycle, d > 1 && r.chance(0.6), d === 3);
    const cyc = ragCycleProcesses(g);
    const blocked = ragBlocked(g);
    const resRows = g.holder.map((h, k) => [rn(k), h === null ? 'libera' : pn(h)]);
    const procRows = g.requests.map((rs, p) => [
      pn(p),
      rs.length === 0 ? '—' : rs.map(rn).join(', '),
    ]);
    const stem =
      `Un sistema ha ${n} processi e ${m} risorse, ciascuna con una sola istanza. Il grafo di allocazione delle risorse ha archi di assegnazione R → P (la risorsa è detenuta dal processo) e archi di richiesta P → R (il processo è in attesa della risorsa).\n\n` +
      `${mdTable(['Risorsa', 'Detenuta da'], resRows)}\n\n${mdTable(['Processo', 'Richiede'], procRows)}\n\n` +
      'Quali processi sono coinvolti in un deadlock, cioè appartengono a un ciclo del grafo? (Un processo che attende solo un processo in deadlock, senza far parte del ciclo, non è considerato coinvolto.)';
    const ans = setText(cyc, pn, 'Nessuno: il grafo non ha cicli');
    const none = 'Nessuno: il grafo non ha cicli';
    const withReq = g.requests.flatMap((rs, p) => (rs.length > 0 ? [p] : []));
    const holders = [...new Set(g.holder.flatMap((h) => (h === null ? [] : [h])))].sort(
      (a, b) => a - b,
    );
    const cands: TxtCand[] = [
      ...(blocked.length !== cyc.length
        ? [
            {
              t: setText(blocked, pn, none),
              note: 'Hai incluso anche processi che attendono un processo del ciclo ma non ne fanno parte.',
            },
          ]
        : []),
      {
        t: setText(withReq, pn, none),
        note: 'Aver richiesto una risorsa non basta: serve un ciclo di attese.',
      },
      {
        t: setText(holders, pn, none),
        note: 'Detenere risorse non implica deadlock: serve un ciclo.',
      },
      ...(cyc.length > 0
        ? [{ t: none, note: 'Il grafo contiene un ciclo: con istanze singole è deadlock.' }]
        : []),
      ...(cyc.length > 2
        ? [{ t: setText(cyc.slice(1), pn, none), note: 'Hai escluso un processo del ciclo.' }]
        : []),
    ];
    const o = txtOpts(ans, cands, [...subsetFallbacks(n, pn), none], r);
    const wf = g.requests
      .map((rs, p) =>
        rs.length === 0
          ? ''
          : `${pn(p)} attende ${[...new Set(rs.flatMap((k) => (g.holder[k] === null ? [] : [pn(g.holder[k]!)])))].join(', ')}`,
      )
      .filter(Boolean)
      .join('; ');
    return {
      ...base,
      stem,
      ...o,
      explanation: `Con istanze singole il deadlock coincide con un ciclo. Grafo di attesa tra processi: ${wf || 'nessuna attesa'}. ${cyc.length > 0 ? `Cicli sui processi ${cyc.map(pn).join(', ')}.` : 'Nessun ciclo: nessun deadlock.'}`,
    };
  }
  // multi-istanza
  const n = d === 2 ? 4 : 5;
  const m = d === 2 ? 3 : r.int(3, 4);
  const want = r.chance(0.7);
  let alloc: Mat = [];
  let request: Mat = [];
  let avail: Vec = [];
  let ok = false;
  for (let attempt = 0; attempt < 4000 && !ok; attempt++) {
    alloc = Array.from({ length: n }, () =>
      Array.from({ length: m }, () => (r.chance(0.15) ? 0 : r.int(0, 2))),
    );
    request = Array.from({ length: n }, () =>
      Array.from({ length: m }, () => (r.chance(0.3) ? 0 : r.int(0, 2))),
    );
    avail = Array.from({ length: m }, () => r.int(0, 1));
    const dd = detectDeadlock(alloc, request, avail).deadlocked.length;
    const lax = attempt > 2000;
    ok = want ? (lax ? dd >= 1 : dd >= 2 && dd < n) : dd === 0;
    if (ok && !want) {
      // evita il caso banale in cui nessuno ha bisogno di attendere
      const need0 = request.filter((rq) => rq.some((x, j) => x > avail[j]!)).length;
      ok = need0 >= 2;
    }
  }
  if (!ok) throw new Error('Impossibile generare uno stato per il rilevamento');
  const res = detectDeadlock(alloc, request, avail);
  const hdr = [
    'Proc.',
    ...RES.slice(0, m).map((x) => `Alloc ${x}`),
    ...RES.slice(0, m).map((x) => `Req ${x}`),
  ];
  const rows = alloc.map((a, i) => [pn(i), ...a, ...request[i]!]);
  const stem =
    `Sistema con ${n} processi e ${m} tipi di risorsa (${RES.slice(0, m).join(', ')}), con più istanze per tipo. Stato corrente (Req = richieste in attesa):\n\n${mdTable(hdr, rows)}\n\nAvailable = ${vec(avail)}.\n\n` +
    "Convenzioni dell'algoritmo di rilevamento: Work = Available; un processo senza risorse allocate è già terminato (Finish = true); a ogni passo si sceglie, tra i processi non terminati con Request ≤ Work, quello di indice più basso, che termina e restituisce la sua Allocation (Work = Work + Allocation). I processi che non terminano sono in deadlock.\n\nQuali processi sono in deadlock?";
  const none = 'Nessuno: tutti i processi possono terminare';
  const ans = setText(res.deadlocked, pn, none);
  const noRel = detectDeadlock(alloc, request, avail, { noRelease: true }).deadlocked;
  const unsatisfiable = request.flatMap((rq, p) =>
    alloc[p]!.some((x) => x > 0) && rq.some((x, j) => x > avail[j]!) ? [p] : [],
  );
  const cands: TxtCand[] = [
    {
      t: setText(noRel, pn, none),
      note: 'Hai dimenticato di restituire le risorse dei processi che terminano.',
    },
    {
      t: setText(unsatisfiable, pn, none),
      note: 'Hai guardato solo Available iniziale, senza iterare dopo le terminazioni.',
    },
    ...(res.deadlocked.length > 0
      ? [{ t: none, note: 'Dopo le terminazioni possibili restano processi con Request > Work.' }]
      : []),
    ...(res.deadlocked.length > 1
      ? [
          {
            t: setText(res.deadlocked.slice(1), pn, none),
            note: 'Hai escluso un processo bloccato.',
          },
        ]
      : []),
  ];
  const o = txtOpts(ans, cands, [...subsetFallbacks(n, pn), none], r);
  let work = [...avail];
  const steps = res.order
    .map((p) => {
      const before = work;
      work = work.map((x, j) => x + alloc[p]![j]!);
      return `${pn(p)} (Request ${vec(request[p]!)} ≤ Work ${vec(before)}) → Work ${vec(work)}`;
    })
    .join('; ');
  return {
    ...base,
    stem,
    ...o,
    explanation: `Work iniziale = ${vec(avail)}. ${steps ? `Terminano: ${steps}.` : 'Nessun processo con risorse può proseguire.'} ${res.deadlocked.length > 0 ? `Restano ${res.deadlocked.map(pn).join(', ')} con Request > Work = ${vec(work)}: deadlock.` : 'Tutti terminano: nessun deadlock.'}`,
  };
}

export const GENERATORS: Record<string, Generator> = {
  'thr.interleaving': genThr,
  'lock.ticket': genTicket,
  'sem.trace': genSem,
  'dl.banchiere': genBanker,
  'dl.rilevamento': genRilevamento,
};
