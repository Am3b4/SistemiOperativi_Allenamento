// Generatori della famiglia 'basics': proc.fork (Lez. 2.1), arch.cache (Lez. 1.1), c.puntatori (Lez. 1.3).

import {
  addressBits,
  amat,
  amat2,
  cacheLines,
  requiredHitRate,
  toBytes,
  toNs,
  type AccessModel,
} from '../engine/cache';
import {
  renderC,
  simulate,
  staticForks,
  staticPrints,
  type Cmp,
  type Cond,
  type Stmt,
} from '../engine/fork';
import {
  arraySize,
  elemAddr2D,
  hex,
  PTR_SIZE,
  ptrAdd,
  ptrDiff,
  sizeOf,
  valueAt,
  type CType,
} from '../engine/pointers';
import type { Difficulty, Distractors, Generator, Notes } from '../engine/question';
import type { Rng } from '../engine/rng';
import { fmt, numericOptions, pickDistractors } from './util';

type Cand = { v: number; note: string };

/** Opzioni numeriche con nota per ogni distrattore (cercata per valore tra i candidati). */
function numWithNotes(
  answer: number,
  cands: Cand[],
  r: Rng,
  opts: { decimals?: number; unit?: string } = {},
): { answer: string; distractors: Distractors; notes: Notes } {
  const o = numericOptions(
    answer,
    cands.map((c) => c.v),
    r,
    opts,
  );
  const notes = o.values.map(
    (v) =>
      cands.find((c) => Math.abs(c.v - v) < 1e-9)?.note ??
      'Valore vicino ma non ottenuto seguendo il procedimento.',
  ) as Notes;
  return { answer: o.answer, distractors: o.distractors, notes };
}

const isNat = (x: number) => Number.isFinite(x) && x >= 0;

// ───────────────────────────── proc.fork ─────────────────────────────

export type ForkAsk = 'total' | 'created' | 'lines';
export interface ForkCase {
  prog: Stmt[];
  ask: ForkAsk;
}

const CMPS: Cmp[] = ['== 0', '!= 0', '> 0'];

function genForkProg(r: Rng, d: Difficulty): Stmt[] {
  let label = 0;
  const lab = () => String.fromCharCode(65 + (label++ % 26));
  const print = (): Stmt => ({ t: 'print', s: lab() });
  const forkCond = (): Cond => ({ k: 'fork', cmp: r.pick(CMPS) });
  const block = (nested: boolean): Stmt[] => {
    const out: Stmt[] = [];
    const n = r.int(1, 2);
    for (let i = 0; i < n; i++) {
      const c = r.int(0, nested ? 3 : 2);
      if (c === 0) out.push(print());
      else if (c === 1) out.push({ t: 'fork' });
      else if (c === 2) out.push({ t: 'fork' }, print());
      else out.push({ t: 'if', cond: { k: 'fork', cmp: '== 0' }, then: [print()] });
    }
    return out;
  };
  const stmt = (): Stmt[] => {
    const maxC = d === 1 ? 2 : d === 2 ? 5 : 8;
    switch (r.int(0, maxC)) {
      case 0:
        return [{ t: 'fork' }];
      case 1:
        return [print()];
      case 2:
        return [
          {
            t: 'for',
            n: r.int(2, 3),
            body: r.chance(0.6) ? [{ t: 'fork' }] : [{ t: 'fork' }, print()],
          },
        ];
      case 3:
        return [
          {
            t: 'if',
            cond: forkCond(),
            then: block(false),
            ...(r.chance(0.4) ? { else: block(false) } : {}),
          },
        ];
      case 4:
      case 5:
        return [
          { t: 'assign' },
          {
            t: 'if',
            cond: { k: 'pid', cmp: r.pick(CMPS) },
            then: block(false),
            ...(r.chance(0.4) ? { else: block(false) } : {}),
          },
        ];
      case 6:
        return [
          {
            t: 'if',
            cond: { k: r.pick(['and', 'or'] as const), a: forkCond(), b: forkCond() },
            then: block(false),
          },
        ];
      case 7:
        return [
          {
            t: 'for',
            n: 2,
            body: [
              { t: 'assign' },
              { t: 'if', cond: { k: 'pid', cmp: r.pick(CMPS) }, then: block(false) },
            ],
          },
        ];
      default:
        return [{ t: 'if', cond: forkCond(), then: block(true) }, print()];
    }
  };
  const n = d === 1 ? r.int(2, 3) : r.int(2, 4);
  const prog: Stmt[] = [];
  for (let i = 0; i < n; i++) prog.push(...stmt());
  prog.push(print());
  return prog;
}

/** Caso fork: programma con 3..16 (24 a diff. 3) processi, almeno 2 righe, e tipo di domanda. */
export function forkCase(r: Rng, d: Difficulty): ForkCase {
  for (let i = 0; i < 500; i++) {
    const prog = genForkProg(r, d);
    try {
      const s = simulate(prog, { maxProcs: 64 });
      if (s.processes >= 3 && s.processes <= (d === 3 ? 24 : 16) && s.lines >= 2 && s.lines <= 30)
        return { prog, ask: r.pick<ForkAsk>(['total', 'created', 'lines']) };
    } catch {
      /* troppi processi: riprova */
    }
  }
  return { prog: [{ t: 'fork' }, { t: 'fork' }, { t: 'print', s: 'A' }], ask: 'total' };
}

export function forkAnswer(c: ForkCase): number {
  const s = simulate(c.prog);
  return c.ask === 'total' ? s.processes : c.ask === 'created' ? s.forkCalls : s.lines;
}

const genFork: Generator = (r, d) => {
  const c = forkCase(r, d);
  const s = simulate(c.prog);
  const naive = simulate(c.prog, { allTrue: true });
  const K = staticForks(c.prog);
  const answer = forkAnswer(c);
  const premise =
    'Si consideri il programma C seguente, eseguito su Linux. Nessuna chiamata a `fork()` fallisce; ' +
    "l'output va su terminale ed è line-buffered, quindi ogni `printf` con `\\n` produce subito una riga.";
  let q: string;
  let cands: Cand[];
  let what: string;
  if (c.ask === 'total') {
    q = 'Quanti processi esistono in totale al termine, **compreso il processo iniziale**?';
    what = `1 + ${s.forkCalls} chiamate a fork() eseguite = ${s.processes} processi`;
    cands = [
      {
        v: s.processes - 1,
        note: 'Esclude il processo iniziale: quello è il numero di processi creati.',
      },
      {
        v: 2 ** K,
        note: 'Assume che ogni fork() sorgente raddoppi i processi, ignorando condizioni e rami non eseguiti.',
      },
      {
        v: naive.processes,
        note: 'Ignora le condizioni: ogni fork() è eseguita solo dai processi che raggiungono davvero quel punto.',
      },
      {
        v: K + 1,
        note: 'Conta una sola esecuzione per ogni fork() del sorgente: ogni processo ha le sue.',
      },
      { v: s.processes + 1, note: 'Un processo in più del dovuto.' },
    ];
  } else if (c.ask === 'created') {
    q = "Quanti processi vengono **creati** durante l'esecuzione (escluso il processo iniziale)?";
    what = `ogni fork() eseguita crea un processo: ${s.forkCalls}`;
    cands = [
      {
        v: s.processes,
        note: 'Include il processo iniziale, che non è stato creato da una fork().',
      },
      {
        v: 2 ** K - 1,
        note: 'Ignora condizioni e rami: non tutti i processi eseguono tutte le fork().',
      },
      { v: naive.forkCalls, note: 'Ignora le condizioni degli if.' },
      { v: K, note: 'Conta le fork() del sorgente invece di quelle eseguite.' },
      { v: s.forkCalls - 1, note: 'Off-by-one.' },
    ];
  } else {
    q = 'Quante righe vengono stampate in totale (da tutti i processi)?';
    const parts = Object.entries(s.perLabel)
      .map(([l, n]) => `"${l}" ${n}×`)
      .join(', ');
    what = `righe per etichetta: ${parts} → ${s.lines}`;
    cands = [
      { v: s.processes, note: 'Confonde il numero di processi con il numero di righe stampate.' },
      {
        v: staticPrints(c.prog),
        note: 'Conta i printf del sorgente senza considerare quante volte vengono eseguiti.',
      },
      { v: naive.lines, note: 'Ignora le condizioni degli if.' },
      { v: s.lines + 1, note: 'Off-by-one.' },
      { v: s.lines - 1, note: 'Off-by-one.' },
    ];
  }
  const o = numWithNotes(answer, cands, r, { decimals: 0 });
  return {
    difficulty: d,
    stem: `${premise}\n\n\`\`\`c\n${renderC(c.prog)}\n\`\`\`\n\n${q}`,
    answer: o.answer,
    distractors: o.distractors,
    notes: o.notes,
    explanation:
      `Dopo ogni fork() il figlio riceve 0 e il padre un PID > 0; padre e figlio proseguono dalla stessa istruzione, ` +
      `ciascuno con la propria copia delle variabili. Seguendo l'albero dei processi: ${what}.`,
    sourceRef: 'Lez. 2.1',
  };
};

// ───────────────────────────── arch.cache ─────────────────────────────

export type CacheSpec =
  | { type: 'amat'; model: AccessModel; hp: number; tc: number; tm: number; tmDisp?: string }
  | { type: 'amat2'; h1: number; t1: number; h2: number; t2: number; tm: number }
  | { type: 'hit'; model: AccessModel; hp: number; tc: number; tm: number }
  | { type: 'bytes'; x: number }
  | { type: 'lines'; x: number; line: number }
  | { type: 'ratio'; x: number; y: number }
  | { type: 'addr'; gib: number };

export function cacheValue(s: CacheSpec): number {
  switch (s.type) {
    case 'amat':
      return amat(s.hp / 100, s.tc, s.tm, s.model);
    case 'amat2':
      return amat2(s.h1 / 100, s.t1, s.h2 / 100, s.t2, s.tm);
    case 'hit':
      return s.hp;
    case 'bytes':
      return toBytes(s.x, 'KiB');
    case 'lines':
      return cacheLines(toBytes(s.x, 'KiB'), s.line);
    case 'ratio':
      return toBytes(s.y, 'MiB') / toBytes(s.x, 'KiB');
    case 'addr':
      return addressBits(toBytes(s.gib, 'GiB'));
  }
}

const is2dec = (v: number) => Math.abs(v * 100 - Math.round(v * 100)) < 1e-6;

export function cacheCase(r: Rng, d: Difficulty): CacheSpec {
  const model = (): AccessModel => r.pick<AccessModel>(['sequenziale', 'parallelo']);
  const tc = () => r.pick([1, 2, 3, 4, 5]);
  const tm = () => r.pick([40, 50, 60, 80, 100, 120]);
  const hp = () => r.pick([80, 85, 90, 92, 95, 96, 98]);
  const pickType = (xs: CacheSpec['type'][]) => r.pick(xs);
  const t = pickType(
    d === 1
      ? ['amat', 'amat', 'amat', 'bytes', 'addr']
      : d === 2
        ? ['amat', 'hit', 'hit', 'lines', 'ratio', 'addr']
        : ['amat2', 'amat2', 'hit', 'lines', 'ratio'],
  );
  switch (t) {
    case 'amat': {
      const tmUs = d === 2 && r.chance(0.5) ? r.pick([0.05, 0.08, 0.1, 0.12]) : undefined;
      return {
        type: 'amat',
        model: model(),
        hp: hp(),
        tc: tc(),
        tm: tmUs !== undefined ? toNs(tmUs, 'µs') : tm(),
        ...(tmUs !== undefined ? { tmDisp: `${tmUs} µs` } : {}),
      };
    }
    case 'amat2': {
      for (let i = 0; i < 100; i++) {
        const s: CacheSpec = {
          type: 'amat2',
          h1: r.pick([90, 92, 94, 95, 96, 98]),
          t1: r.pick([1, 2]),
          h2: r.pick([50, 60, 70, 75, 80, 90]),
          t2: r.pick([8, 10, 12, 15, 20]),
          tm: r.pick([80, 100, 120, 150, 200]),
        };
        if (is2dec(cacheValue(s))) return s;
      }
      return { type: 'amat2', h1: 95, t1: 1, h2: 80, t2: 10, tm: 100 };
    }
    case 'hit': {
      const m = d === 3 ? 'parallelo' : model();
      return { type: 'hit', model: m, hp: r.int(88, 99), tc: tc(), tm: tm() };
    }
    case 'bytes':
      return { type: 'bytes', x: r.pick([2, 4, 8, 16, 32, 64]) };
    case 'lines':
      return { type: 'lines', x: r.pick([16, 32, 64, 128, 256]), line: r.pick([32, 64, 128]) };
    case 'ratio':
      return { type: 'ratio', x: r.pick([32, 64, 128, 256]), y: r.pick([1, 2, 4, 8]) };
    default:
      return { type: 'addr', gib: r.pick([1, 2, 4, 8, 16, 64]) };
  }
}

const modelText = (m: AccessModel) =>
  m === 'sequenziale'
    ? 'La memoria principale viene interrogata **solo dopo** il miss in cache (un miss costa quindi tempo cache + tempo memoria).'
    : 'Cache e memoria principale vengono interrogate **in parallelo** (un miss costa solo il tempo della memoria).';

const genCache: Generator = (r, d) => {
  const s = cacheCase(r, d);
  const v = cacheValue(s);
  const base = { difficulty: d, sourceRef: 'Lez. 1.1' } as const;
  switch (s.type) {
    case 'amat': {
      const h = s.hp / 100;
      const other = amat(h, s.tc, s.tm, s.model === 'sequenziale' ? 'parallelo' : 'sequenziale');
      const o = numWithNotes(
        v,
        [
          { v: other, note: 'Usa il modello di accesso opposto a quello dichiarato.' },
          { v: amat(1 - h, s.tc, s.tm, s.model), note: 'Scambia hit rate e miss rate.' },
          {
            v: s.tc + h * s.tm,
            note: 'Applica il tempo di memoria alla frazione di hit invece che ai miss.',
          },
          { v: (1 - h) * s.tm, note: 'Dimentica il tempo di accesso alla cache.' },
          {
            v: (s.tc + s.tm) / 2,
            note: "Media semplice dei due tempi, senza pesare con l'hit rate.",
          },
        ],
        r,
        { decimals: 2, unit: 'ns' },
      );
      const tmTxt = s.tmDisp ?? `${s.tm} ns`;
      const f =
        s.model === 'sequenziale'
          ? 't<sub>c</sub> + (1 − h)·t<sub>m</sub>'
          : 'h·t<sub>c</sub> + (1 − h)·t<sub>m</sub>';
      return {
        ...base,
        stem:
          `Una cache ha hit rate ${s.hp} %, tempo di accesso ${s.tc} ns; la memoria principale ha tempo di accesso ${tmTxt}. ` +
          `${modelText(s.model)} Qual è il tempo medio di accesso?`,
        answer: o.answer,
        distractors: o.distractors,
        notes: o.notes,
        explanation: `Con t<sub>m</sub> = ${fmt(s.tm, 0)} ns${s.tmDisp ? ` (${s.tmDisp})` : ''}: T = ${f} = ${fmt(v)} ns.`,
      };
    }
    case 'amat2': {
      const h1 = s.h1 / 100;
      const h2 = s.h2 / 100;
      const o = numWithNotes(
        v,
        [
          { v: s.t1 + (1 - h1) * s.t2, note: 'Ignora i miss di L2, che vanno in memoria.' },
          {
            v: s.t1 + (1 - h1) * (1 - h2) * s.tm,
            note: 'Dimentica il tempo di accesso a L2 sui miss di L1.',
          },
          { v: amat2(h2, s.t1, h1, s.t2, s.tm), note: 'Scambia gli hit rate di L1 e L2.' },
          { v: amat(h1, s.t1, s.tm), note: 'Ignora completamente L2.' },
          { v: s.t1 + s.t2 + s.tm, note: 'Somma i tre tempi senza pesarli con le probabilità.' },
        ],
        r,
        { decimals: 2, unit: 'ns' },
      );
      return {
        ...base,
        stem:
          `Un sistema ha due livelli di cache. L1: hit rate ${s.h1} %, tempo ${s.t1} ns. L2: hit rate locale ${s.h2} % ` +
          `(calcolato sugli accessi che mancano L1), tempo ${s.t2} ns. Memoria principale: ${s.tm} ns. ` +
          `Ogni livello è interrogato solo dopo il miss del precedente. Qual è il tempo medio di accesso?`,
        answer: o.answer,
        distractors: o.distractors,
        notes: o.notes,
        explanation:
          `T = t<sub>1</sub> + (1 − h<sub>1</sub>)·[t<sub>2</sub> + (1 − h<sub>2</sub>)·t<sub>m</sub>] = ` +
          `${s.t1} + ${fmt(1 - h1)}·[${s.t2} + ${fmt(1 - h2)}·${s.tm}] = ${fmt(v)} ns.`,
      };
    }
    case 'hit': {
      const target = Number(fmt(amat(s.hp / 100, s.tc, s.tm, s.model), 2));
      const h = requiredHitRate(target, s.tc, s.tm, s.model) * 100;
      const otherModel: AccessModel = s.model === 'sequenziale' ? 'parallelo' : 'sequenziale';
      let alt = NaN;
      try {
        alt = requiredHitRate(target, s.tc, s.tm, otherModel) * 100;
      } catch {
        /* non raggiungibile nell'altro modello */
      }
      const o = numWithNotes(
        h,
        [
          { v: 100 - h, note: "È il miss rate, non l'hit rate." },
          { v: alt, note: 'Usa il modello di accesso opposto a quello dichiarato.' },
          {
            v: (target / s.tm) * 100,
            note: 'Rapporta il tempo obiettivo al solo tempo della memoria.',
          },
          { v: h - 1, note: 'Valore vicino ma non corretto.' },
          { v: h + 1, note: 'Valore vicino ma non corretto.' },
        ].filter((c) => isNat(c.v) && c.v <= 100),
        r,
        { decimals: 1, unit: '%' },
      );
      return {
        ...base,
        stem:
          `Una cache ha tempo di accesso ${s.tc} ns, la memoria principale ${s.tm} ns. ${modelText(s.model)} ` +
          `Quale hit rate serve per ottenere un tempo medio di accesso di ${fmt(target)} ns?`,
        answer: o.answer,
        distractors: o.distractors,
        notes: o.notes,
        explanation:
          (s.model === 'sequenziale'
            ? `${fmt(target)} = ${s.tc} + (1 − h)·${s.tm} ⇒ 1 − h = ${fmt((target - s.tc) / s.tm, 4)}`
            : `${fmt(target)} = h·${s.tc} + (1 − h)·${s.tm} ⇒ h = (${s.tm} − ${fmt(target)}) / (${s.tm} − ${s.tc})`) +
          ` ⇒ h = ${fmt(h, 1)} %.`,
      };
    }
    case 'bytes': {
      const o = numWithNotes(
        v,
        [
          { v: s.x * 1000, note: 'Usa il prefisso decimale (KB = 1000 B) invece di KiB = 1024 B.' },
          { v: s.x * 1024 * 8, note: 'È il numero di bit, non di byte.' },
          { v: s.x * 1024 - 1, note: 'Off-by-one.' },
          { v: s.x * 100, note: 'Valore vicino ma non corretto.' },
        ],
        r,
        { decimals: 0, unit: 'byte' },
      );
      return {
        ...base,
        stem: `Una cache ha capacità ${s.x} KiB. Quanti byte può contenere?`,
        answer: o.answer,
        distractors: o.distractors,
        notes: o.notes,
        explanation: `1 KiB = 2<sup>10</sup> = 1024 B, quindi ${s.x} · 1024 = ${v} B.`,
      };
    }
    case 'lines': {
      const o = numWithNotes(
        v,
        [
          { v: Math.round((s.x * 1000) / s.line), note: 'Usa KB = 1000 B invece di KiB = 1024 B.' },
          {
            v: (s.x * 8192) / s.line,
            note: 'Tratta la dimensione della linea come bit invece che byte.',
          },
          {
            v: s.x * 1024 * s.line,
            note: 'Moltiplica invece di dividere per la dimensione della linea.',
          },
          { v: v / 2, note: 'Valore dimezzato.' },
        ],
        r,
        { decimals: 0 },
      );
      return {
        ...base,
        stem: `Una cache da ${s.x} KiB è organizzata in linee da ${s.line} byte. Quante linee contiene?`,
        answer: o.answer,
        distractors: o.distractors,
        notes: o.notes,
        explanation: `${s.x} KiB = ${s.x}·1024 = ${toBytes(s.x, 'KiB')} B; ${toBytes(s.x, 'KiB')} / ${s.line} = ${v} linee.`,
      };
    }
    case 'ratio': {
      const o = numWithNotes(
        v,
        [
          { v: Math.round((s.y * 1000) / s.x), note: 'Usa 1 MiB = 1000 KiB invece di 1024 KiB.' },
          { v: s.y / s.x, note: 'Non converte MiB in KiB prima di dividere.' },
          { v: v * 8, note: 'Valore moltiplicato per 8 (bit/byte).' },
          { v: v / 2, note: 'Valore dimezzato.' },
        ],
        r,
        { decimals: 0 },
      );
      return {
        ...base,
        stem: `Una cache L1 ha capacità ${s.x} KiB e una cache L2 ${s.y} MiB. Quante volte L2 è più grande di L1?`,
        answer: o.answer,
        distractors: o.distractors,
        notes: o.notes,
        explanation: `${s.y} MiB = ${s.y}·1024 = ${s.y * 1024} KiB; ${s.y * 1024} / ${s.x} = ${v}.`,
      };
    }
    case 'addr': {
      const gb = Math.log2(s.gib);
      const o = numWithNotes(
        v,
        [
          { v: 20 + gb, note: 'Usa 2^20 (MiB) invece di 2^30 (GiB).' },
          { v: 40 + gb, note: 'Usa 2^40 (TiB) invece di 2^30 (GiB).' },
          { v: 30 + gb - 1, note: 'Off-by-one.' },
          { v: 30 + gb + 1, note: 'Off-by-one.' },
        ],
        r,
        { decimals: 0, unit: 'bit' },
      );
      return {
        ...base,
        stem: `Quanti bit di indirizzo servono per indirizzare ogni byte di una memoria da ${s.gib} GiB?`,
        answer: o.answer,
        distractors: o.distractors,
        notes: o.notes,
        explanation: `${s.gib} GiB = 2<sup>${gb}</sup>·2<sup>30</sup> = 2<sup>${v}</sup> byte, quindi servono ${v} bit.`,
      };
    }
  }
};

// ───────────────────────────── c.puntatori ─────────────────────────────

export type PtrSpec =
  | { type: 'add'; t: CType; base: number; k: number }
  | { type: 'elem2d'; t: CType; base: number; rows: number; cols: number; i: number; j: number }
  | { type: 'diff'; t: CType; base: number; n: number; i: number; j: number; bytes: boolean }
  | {
      type: 'sizeof';
      t: CType;
      dims: number[];
      what: 'all' | 'row' | 'count';
    }
  | {
      type: 'value';
      arr: number[];
      t: CType;
      s1: number;
      step: boolean;
      k: number;
      form: 'deref' | 'index';
    };

export type PtrCase = PtrSpec & { upper: boolean };

export function ptrValue(s: PtrCase): number {
  switch (s.type) {
    case 'add':
      return ptrAdd(s.base, s.k, s.t);
    case 'elem2d':
      return elemAddr2D(s.base, s.i, s.j, s.cols, s.t);
    case 'diff': {
      const dd = ptrDiff(ptrAdd(s.base, s.j, s.t), ptrAdd(s.base, s.i, s.t), s.t);
      return s.bytes ? dd * sizeOf(s.t) : dd;
    }
    case 'sizeof': {
      const full = arraySize(s.t, s.dims);
      return s.what === 'all'
        ? full
        : s.what === 'row'
          ? arraySize(s.t, s.dims.slice(1))
          : s.dims[0]!;
    }
    case 'value':
      return valueAt(s.arr, s.s1 + (s.step ? 1 : 0), s.k);
  }
}

export function ptrCase(r: Rng, d: Difficulty): PtrCase {
  const upper = r.chance(0.5);
  const base = 0x10000000 + r.int(0, 0xfffff) * 16;
  const anyT = () => r.pick<CType>(['short', 'int', 'double']);
  const type = r.pick<PtrSpec['type']>(
    d === 1
      ? ['add', 'add', 'sizeof', 'diff']
      : d === 2
        ? ['add', 'elem2d', 'diff', 'sizeof', 'value']
        : ['elem2d', 'diff', 'value', 'value', 'sizeof'],
  );
  switch (type) {
    case 'add':
      return { type, t: anyT(), base, k: d === 1 ? r.int(2, 9) : r.int(-6, 12) || 3, upper };
    case 'elem2d': {
      const rows = r.int(3, 6);
      const cols = r.int(3, 7);
      return {
        type,
        t: anyT(),
        base,
        rows,
        cols,
        i: r.int(1, rows - 1),
        j: r.int(1, cols - 1),
        upper,
      };
    }
    case 'diff': {
      const n = r.int(8, 14);
      let i = r.int(0, n - 1);
      let j = r.int(0, n - 1);
      if (j === i) j = (j + 3) % n;
      if (d < 3 && j < i) [i, j] = [j, i];
      return {
        type,
        t: r.pick<CType>(['short', 'int', 'double']),
        base,
        n,
        i,
        j,
        bytes: d === 3 && r.chance(0.5),
        upper,
      };
    }
    case 'sizeof': {
      const two = d > 1 && r.chance(0.7);
      const dims = two ? [r.int(2, 6), r.int(2, 7)] : [r.int(3, 12)];
      const what = two
        ? r.pick<'all' | 'row' | 'count'>(['all', 'row', 'count'])
        : r.pick<'all' | 'count'>(['all', 'count']);
      return { type, t: r.pick<CType>(['char', 'short', 'int', 'double']), dims, what, upper };
    }
    default: {
      const n = r.int(6, 9);
      const arr = Array.from({ length: n }, () => r.int(1, 99));
      const step = d === 3;
      const s1 = r.int(0, n - 3);
      const lo = -(s1 + (step ? 1 : 0));
      const hi = n - 1 - (s1 + (step ? 1 : 0));
      let k = r.int(Math.max(lo, d === 3 ? -3 : 0), Math.min(hi, 4));
      if (k === 0) k = hi > 0 ? 1 : -1;
      return {
        type: 'value',
        arr,
        t: r.pick<CType>(['short', 'int']),
        s1,
        step,
        k,
        form: r.chance(0.5) ? 'deref' : 'index',
        upper,
      };
    }
  }
}

const SIZES_TEXT = 'Dimensioni: `char` 1 B, `short` 2 B, `int` 4 B, `double` 8 B, puntatore 8 B.';
const HEX_FALLBACK_NOTE = 'Indirizzo vicino ma non corretto.';

function hexOptions(
  answer: number,
  cands: { v: number; note: string }[],
  upper: boolean,
  r: Rng,
): { answer: string; distractors: Distractors; notes: Notes } {
  const ans = hex(answer, upper);
  const ok = cands.filter((c) => c.v >= 0);
  const fallbacks = [-2, -1, 1, 2, 3]
    .map((m) => answer + m * 16)
    .filter((x) => x >= 0)
    .map((x) => hex(x, upper));
  const distractors = pickDistractors(
    ans,
    ok.map((c) => hex(c.v, upper)),
    fallbacks,
    r,
  );
  const notes = distractors.map(
    (t) => ok.find((c) => hex(c.v, upper) === t)?.note ?? HEX_FALLBACK_NOTE,
  ) as Notes;
  return { answer: ans, distractors, notes };
}

const genPointers: Generator = (r, d) => {
  const s = ptrCase(r, d);
  const v = ptrValue(s);
  const base = { difficulty: d, sourceRef: 'Lez. 1.3' } as const;
  const bs = (b: number) => hex(b, s.upper);
  switch (s.type) {
    case 'add': {
      const sz = sizeOf(s.t);
      const expr = s.k >= 0 ? `p + ${s.k}` : `p - ${-s.k}`;
      const o = hexOptions(
        v,
        [
          {
            v: s.base + s.k,
            note: "Dimentica la scalatura: l'aritmetica dei puntatori somma k elementi, non k byte.",
          },
          {
            v: s.base + s.k * PTR_SIZE,
            note: 'Scala per la dimensione di un puntatore (8) invece che del tipo puntato.',
          },
          { v: s.base + (s.k + 1) * sz, note: 'Off-by-one: un elemento in più.' },
          { v: s.base + (s.k - 1) * sz, note: 'Off-by-one: un elemento in meno.' },
        ],
        s.upper,
        r,
      );
      return {
        ...base,
        stem: `${SIZES_TEXT}\n\n\`\`\`c\n${s.t} *p = (${s.t} *)${bs(s.base)};\n${s.t} *q = ${expr};\n\`\`\`\n\nQuale valore ha \`q\`?`,
        answer: o.answer,
        distractors: o.distractors,
        notes: o.notes,
        explanation: `\`p + k\` avanza di k·sizeof(${s.t}) = ${s.k}·${sz} = ${s.k * sz} byte: ${bs(s.base)} ${s.k * sz < 0 ? '−' : '+'} ${Math.abs(s.k * sz)} = ${o.answer}.`,
      };
    }
    case 'elem2d': {
      const sz = sizeOf(s.t);
      const o = hexOptions(
        v,
        [
          {
            v: s.base + (s.i * s.rows + s.j) * sz,
            note: 'Usa il numero di righe al posto del numero di colonne come lunghezza di riga.',
          },
          { v: s.base + (s.j * s.cols + s.i) * sz, note: 'Scambia indice di riga e di colonna.' },
          {
            v: s.base + (s.i + s.j) * sz,
            note: 'Somma gli indici senza moltiplicare la riga per il numero di colonne.',
          },
          {
            v: s.base + s.i * s.cols + s.j,
            note: 'Dimentica la scalatura per la dimensione del tipo.',
          },
          { v: s.base + (s.i * s.cols + s.j + 1) * sz, note: 'Off-by-one.' },
        ],
        s.upper,
        r,
      );
      return {
        ...base,
        stem: `${SIZES_TEXT} Gli array multidimensionali sono memorizzati per righe.\n\n\`\`\`c\n${s.t} a[${s.rows}][${s.cols}];   /* &a[0][0] = ${bs(s.base)} */\n\`\`\`\n\nQual è l'indirizzo di \`&a[${s.i}][${s.j}]\`?`,
        answer: o.answer,
        distractors: o.distractors,
        notes: o.notes,
        explanation: `Indice lineare = ${s.i}·${s.cols} + ${s.j} = ${s.i * s.cols + s.j}; offset = ${s.i * s.cols + s.j}·${sz} = ${(s.i * s.cols + s.j) * sz} byte; ${bs(s.base)} + offset = ${o.answer}.`,
      };
    }
    case 'diff': {
      const sz = sizeOf(s.t);
      const elems = s.j - s.i;
      const o = numWithNotes(
        v,
        s.bytes
          ? [
              {
                v: elems,
                note: 'È la differenza in elementi: con il cast a `char *` si misura in byte.',
              },
              { v: -v, note: 'Segno invertito (p − q invece di q − p).' },
              { v: v + sz, note: 'Off-by-one di un elemento.' },
              { v: v - sz, note: 'Off-by-one di un elemento.' },
            ]
          : [
              {
                v: elems * sz,
                note: 'È la differenza in byte: tra puntatori a `T` il risultato è in elementi.',
              },
              { v: -elems, note: 'Segno invertito (p − q invece di q − p).' },
              { v: elems + 1, note: 'Off-by-one.' },
              { v: elems - 1, note: 'Off-by-one.' },
            ],
        r,
        { decimals: 0 },
      );
      return {
        ...base,
        stem:
          `${SIZES_TEXT}\n\n\`\`\`c\n${s.t} a[${s.n}];\n${s.t} *p = &a[${s.i}];\n${s.t} *q = &a[${s.j}];\n\`\`\`\n\n` +
          (s.bytes ? 'Quanto vale `(char *)q - (char *)p` (in byte)?' : 'Quanto vale `q - p`?'),
        answer: o.answer,
        distractors: o.distractors,
        notes: o.notes,
        explanation:
          `q − p = ${s.j} − ${s.i} = ${elems} elementi` +
          (s.bytes ? `; in byte: ${elems}·${sz} = ${v}.` : '.'),
      };
    }
    case 'sizeof': {
      const sz = sizeOf(s.t);
      const decl = `${s.t} a${s.dims.map((x) => `[${x}]`).join('')};`;
      const total = s.dims.reduce((a, b) => a * b, 1);
      let expr: string;
      let cands: Cand[];
      let why: string;
      if (s.what === 'all') {
        expr = 'sizeof(a)';
        why = `${s.dims.join('·')} elementi · ${sz} B = ${v} B`;
        cands = [
          {
            v: total,
            note: 'È il numero di elementi: manca la moltiplicazione per sizeof del tipo.',
          },
          {
            v: PTR_SIZE,
            note: "È la dimensione di un puntatore: `sizeof(a)` su un array dà l'intero array.",
          },
          { v: total * PTR_SIZE, note: 'Usa 8 byte per elemento (dimensione di un puntatore).' },
          { v: v + sz, note: 'Off-by-one: un elemento in più.' },
        ];
      } else if (s.what === 'row') {
        expr = 'sizeof(a[0])';
        why = `una riga ha ${s.dims[1]} elementi da ${sz} B = ${v} B`;
        cands = [
          { v: s.dims[1]!, note: 'È il numero di colonne: manca la dimensione del tipo.' },
          {
            v: arraySize(s.t, [s.dims[0]!]),
            note: 'Usa il numero di righe invece del numero di colonne.',
          },
          {
            v: arraySize(s.t, s.dims),
            note: "È la dimensione dell'intera matrice, non di una riga.",
          },
          { v: PTR_SIZE, note: 'È la dimensione di un puntatore.' },
        ];
      } else {
        expr = 'sizeof(a) / sizeof(a[0])';
        why = `${arraySize(s.t, s.dims)} B / ${arraySize(s.t, s.dims.slice(1))} B = ${v}`;
        cands = [
          {
            v: total,
            note: 'Conta tutti gli elementi scalari, non gli elementi di primo livello.',
          },
          { v: arraySize(s.t, s.dims), note: 'È la dimensione in byte, non il rapporto.' },
          { v: s.dims[s.dims.length - 1]!, note: "Prende l'ultima dimensione invece della prima." },
          { v: v + 1, note: 'Off-by-one.' },
        ];
      }
      const o = numWithNotes(v, cands, r, { decimals: 0 });
      return {
        ...base,
        stem: `${SIZES_TEXT}\n\n\`\`\`c\n${decl}\n\`\`\`\n\nQuanto vale \`${expr}\`${s.what === 'count' ? '' : ' (in byte)'}?`,
        answer: o.answer,
        distractors: o.distractors,
        notes: o.notes,
        explanation: `${why}.`,
      };
    }
    case 'value': {
      const idx = s.s1 + (s.step ? 1 : 0) + s.k;
      const expr = s.form === 'deref' ? `*(p + ${s.k})`.replace('+ -', '- ') : `p[${s.k}]`;
      const lines = [
        `${s.t} a[] = {${s.arr.join(', ')}};`,
        `${s.t} *p = a + ${s.s1};`,
        ...(s.step ? ['p++;'] : []),
      ];
      const pIdx = s.s1 + (s.step ? 1 : 0);
      const o = numWithNotes(
        v,
        [
          {
            v: s.arr[Math.min(Math.max(s.k, 0), s.arr.length - 1)]!,
            note: 'Indicizza `a` con k, ignorando che `p` non punta ad `a[0]`.',
          },
          {
            v: s.arr[pIdx]! + s.k,
            note: 'Somma k al valore puntato invece di spostare il puntatore.',
          },
          {
            v: s.arr[Math.min(Math.max(idx + 1, 0), s.arr.length - 1)]!,
            note: 'Off-by-one verso destra.',
          },
          {
            v: s.arr[Math.min(Math.max(idx - 1, 0), s.arr.length - 1)]!,
            note: 'Off-by-one verso sinistra.',
          },
          { v: s.arr[pIdx]!, note: 'È il valore puntato da `p`, senza lo spostamento k.' },
        ],
        r,
        { decimals: 0 },
      );
      return {
        ...base,
        stem: `\`\`\`c\n${lines.join('\n')}\n\`\`\`\n\nQuale valore ha \`${expr}\`?`,
        answer: o.answer,
        distractors: o.distractors,
        notes: o.notes,
        explanation: `Dopo le istruzioni \`p\` punta ad \`a[${pIdx}]\`; \`${expr}\` accede ad \`a[${pIdx} ${s.k < 0 ? '−' : '+'} ${Math.abs(s.k)}]\` = \`a[${idx}]\` = ${v}.`,
      };
    }
  }
};

export const GENERATORS: Record<string, Generator> = {
  'proc.fork': genFork,
  'arch.cache': genCache,
  'c.puntatori': genPointers,
};
