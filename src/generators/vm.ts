// Generatori della famiglia 'vm' (Lez. 2.7): algoritmi di rimpiazzo delle pagine e tempo di
// accesso effettivo con page fault. Risposte e distrattori sono calcolati da `engine/replacement`.

import type { Difficulty, Distractors, Generator, Notes, QuestionData } from '../engine/question';
import type { Rng } from '../engine/rng';
import {
  eat,
  fillFaults,
  maxFaultRate,
  pFromOneIn,
  pFromPercent,
  simulate,
  toNs,
  type ReplPolicy,
  type ReplResult,
} from '../engine/replacement';
import { fmt, mdTable, numericOptions, pickDistractors } from './util';

const POLICY_NAME: Record<ReplPolicy, string> = {
  fifo: 'FIFO',
  lru: 'LRU',
  opt: 'OPT (ottimo)',
  clock: 'Clock (second chance)',
};

type ReplMetric = 'faults' | 'hitrate' | 'final' | 'victim';

export interface ReplSpec {
  refs: number[];
  frames: number;
  policy: ReplPolicy;
  metric: ReplMetric;
  /** Solo `victim`: indice (da 0) del riferimento. */
  step?: number;
}

// --- Dati ------------------------------------------------------------------------------------

function genRefs(r: Rng, n: number, alpha: number, k: number): number[] {
  for (let attempt = 0; attempt < 50; attempt++) {
    const refs: number[] = [];
    for (let i = 0; i < n; i++) {
      if (i > 2 && r.chance(0.3)) refs.push(refs[i - r.int(1, 3)]!);
      else refs.push(r.int(1, alpha));
    }
    // serve almeno una pagina in più dei frame, altrimenti nessun rimpiazzo
    if (new Set(refs).size > k) return refs;
  }
  return Array.from({ length: n }, (_, i) => (i % (k + 1)) + 1);
}

function genRepl(r: Rng, d: Difficulty): ReplSpec {
  const policies: ReplPolicy[][] = [
    ['fifo', 'lru'],
    ['fifo', 'lru', 'opt'],
    ['fifo', 'lru', 'opt', 'clock'],
  ];
  const frames = d === 1 ? 3 : r.int(3, 4);
  const n = d === 1 ? r.int(10, 12) : d === 2 ? r.int(12, 15) : r.int(15, 20);
  const alpha = d === 1 ? 5 : frames + r.int(2, 3);
  const refs = genRefs(r, n, alpha, frames);
  const policy = r.pick(policies[d - 1]!);
  const metrics: ReplMetric[][] = [
    ['faults', 'faults', 'final'],
    ['faults', 'hitrate', 'final', 'victim'],
    ['faults', 'hitrate', 'final', 'victim', 'victim'],
  ];
  const metric = r.pick(metrics[d - 1]!);
  const spec: ReplSpec = { refs, frames, policy, metric };
  if (metric === 'victim') {
    const res = simulate(refs, frames, policy);
    const cand = res.steps.filter((s) => s.victim !== null).map((s) => s.index);
    spec.step = r.pick(cand);
  }
  return spec;
}

// --- Rendering -------------------------------------------------------------------------------

function conventions(policy: ReplPolicy, frames: number): string {
  const base = `Memoria con ${frames} frame inizialmente vuoti, paginazione a richiesta pura: anche i fault di caricamento nei frame vuoti contano.`;
  switch (policy) {
    case 'fifo':
      return `${base} I frame vuoti si riempiono in ordine.`;
    case 'lru':
      return `${base} I frame vuoti si riempiono in ordine.`;
    case 'opt':
      return `${base} A parità (pagine che non verranno più riferite) si sfratta quella caricata da più tempo.`;
    case 'clock':
      return `${base} I frame vuoti si riempiono in ordine; lo use bit vale 1 al caricamento e a ogni riferimento; la lancetta parte dal frame 0, azzera i bit a 1 scorrendo e, dopo ogni rimpiazzo, avanza di una posizione.`;
  }
}

function trace(res: ReplResult): string {
  const clock = res.policy === 'clock';
  const header = [
    'Passo',
    'Rif.',
    ...Array.from({ length: res.frames }, (_, i) => `F${i}`),
    'Esito',
    ...(clock ? ['Lancetta'] : []),
  ];
  const rows = res.steps.map((s) => [
    s.index + 1,
    s.page,
    ...s.frames.map((p, i) => (p === null ? '–' : clock ? `${p} (${s.useBits![i]})` : `${p}`)),
    s.hit ? 'hit' : s.victim === null ? 'fault' : `fault (sfratta ${s.victim})`,
    ...(clock ? [s.hand!] : []),
  ]);
  const legend = clock
    ? '\n\nTra parentesi lo use bit; «Lancetta» è la posizione dopo il passo.'
    : '';
  return mdTable(header, rows) + legend;
}

/** Tutti i sottoinsiemi di `size` elementi (ordine crescente). */
function subsets(xs: number[], size: number): number[][] {
  if (size === 0) return [[]];
  if (xs.length < size) return [];
  const [h, ...t] = xs;
  return [...subsets(t, size - 1).map((x) => [h!, ...x]), ...subsets(t, size)];
}

const setText = (xs: number[]) => `{${xs.join(', ')}}`;

interface Cand<T> {
  v: T;
  note: string;
}

function noteFor<T>(cands: Cand<T>[], v: T, same: (a: T, b: T) => boolean): string {
  return (
    cands.find((c) => same(c.v, v))?.note ?? 'Non corrisponde alla simulazione passo per passo.'
  );
}

function renderRepl(spec: ReplSpec, r: Rng, d: Difficulty): QuestionData {
  const { refs, frames, policy, metric } = spec;
  const res = simulate(refs, frames, policy);
  const others = (['fifo', 'lru', 'opt', 'clock'] as const)
    .filter((p) => p !== policy)
    .map((p) => ({ p, res: simulate(refs, frames, p) }));
  const refText = refs.join(', ');
  const head = `Stringa di riferimenti: ${refText}. ${conventions(policy, frames)}`;
  const n = refs.length;
  const fill = fillFaults(refs, frames);
  const table = trace(res);
  let stem: string;
  let answer: string;
  let distractors: Distractors;
  let notes: Notes;
  let summary: string;

  if (metric === 'faults') {
    stem = `${head}\n\nQuanti page fault si verificano con la politica ${POLICY_NAME[policy]}?`;
    const cands: Cand<number>[] = [
      { v: res.faults - fill, note: 'Non hai contato i fault di caricamento iniziali.' },
      ...others.map((o) => ({
        v: o.res.faults,
        note: `Numero di fault con ${POLICY_NAME[o.p]}, non con ${POLICY_NAME[policy]}.`,
      })),
      { v: res.hits, note: 'Hai contato gli hit invece dei fault.' },
      { v: res.faults + 1, note: 'Errore di conteggio di un passo.' },
    ];
    const o = numericOptions(
      res.faults,
      cands.map((c) => c.v),
      r,
      { decimals: 0, step: 1 },
    );
    answer = o.answer;
    distractors = o.distractors;
    notes = o.values.map((v) => noteFor(cands, v, (a, b) => a === b)) as typeof notes;
    summary = `Fault totali: ${res.faults} su ${n} riferimenti (${res.hits} hit).`;
  } else if (metric === 'hitrate') {
    stem = `${head}\n\nQual è l'hit rate (hit / riferimenti totali) con la politica ${POLICY_NAME[policy]}? Valore in percentuale.`;
    const pct = (x: number) => x * 100;
    const cands: Cand<number>[] = [
      { v: pct(1 - res.hitRate), note: "È il tasso di fault, non l'hit rate." },
      {
        v: pct(res.hits / (n - fill)),
        note: 'Hai escluso i fault di caricamento iniziali dal denominatore.',
      },
      ...others.map((o) => ({
        v: pct(o.res.hitRate),
        note: `Hit rate con ${POLICY_NAME[o.p]}, non con ${POLICY_NAME[policy]}.`,
      })),
      { v: pct((res.hits + 1) / n), note: 'Hit contati in eccesso di uno.' },
    ];
    const o = numericOptions(
      pct(res.hitRate),
      cands.map((c) => c.v),
      r,
      { decimals: 1, unit: '%', step: 4 },
    );
    answer = o.answer;
    distractors = o.distractors;
    notes = o.values.map((v) =>
      noteFor(cands, v, (a, b) => fmt(a, 1) === fmt(b, 1)),
    ) as typeof notes;
    summary = `Hit: ${res.hits} su ${n} riferimenti, cioè ${res.hits}/${n} = ${fmt(pct(res.hitRate), 1)} %.`;
  } else if (metric === 'final') {
    stem = `${head}\n\nQuali pagine sono in memoria dopo l'ultimo riferimento (${POLICY_NAME[policy]})?`;
    answer = setText(res.finalSet);
    const cands: Cand<string>[] = others
      .filter((o) => setText(o.res.finalSet) !== answer)
      .map((o) => ({
        v: setText(o.res.finalSet),
        note: `Contenuto finale con ${POLICY_NAME[o.p]}, non con ${POLICY_NAME[policy]}.`,
      }));
    // ultime k pagine distinte riferite (stato tipico di LRU) come errore generico
    const recent: number[] = [];
    for (let i = n - 1; i >= 0 && recent.length < frames; i--)
      if (!recent.includes(refs[i]!)) recent.push(refs[i]!);
    cands.push({
      v: setText([...recent].sort((a, b) => a - b)),
      note: 'Sono le ultime pagine riferite (come in LRU), non quelle residenti con questa politica.',
    });
    const all = [...new Set(refs)].sort((a, b) => a - b);
    const fallbacks = [
      ...subsets(all, res.finalSet.length),
      ...(all.length < res.finalSet.length + 2 ? subsets(all, res.finalSet.length - 1) : []),
    ].map(setText);
    distractors = pickDistractors(
      answer,
      cands.map((c) => c.v),
      fallbacks,
      r,
    );
    notes = distractors.map((x) => noteFor(cands, x, (a, b) => a === b)) as typeof notes;
    summary = `Alla fine i frame contengono ${setText(res.finalSet)}.`;
  } else {
    const i = spec.step!;
    const st = res.steps[i]!;
    const before = i === 0 ? [] : res.steps[i - 1]!.frames.filter((x): x is number => x !== null);
    stem = `${head}\n\nAl riferimento numero ${i + 1} (pagina ${st.page}) avviene un rimpiazzo con la politica ${POLICY_NAME[policy]}. Quale pagina viene sfrattata?`;
    answer = String(st.victim);
    const cands: Cand<string>[] = [];
    for (const o of others) {
      const v = o.res.steps[i]!.victim;
      if (v !== null)
        cands.push({
          v: String(v),
          note: `È la vittima scelta da ${POLICY_NAME[o.p]}, non da ${POLICY_NAME[policy]}.`,
        });
    }
    for (const p of before)
      cands.push({ v: String(p), note: "Questa pagina resta in memoria: un'altra è preferita." });
    cands.push({
      v: String(st.page),
      note: 'È la pagina appena richiesta: viene caricata, non sfrattata.',
    });
    const free = 'Nessuna: c’è ancora un frame libero';
    if (new Set(refs).size < 5)
      cands.push({ v: free, note: 'I frame sono già tutti occupati: serve una vittima.' });
    const fallbacks = [...new Set(refs)].map(String);
    distractors = pickDistractors(
      answer,
      cands.map((c) => c.v),
      fallbacks,
      r,
    );
    notes = distractors.map((x) => noteFor(cands, x, (a, b) => a === b)) as typeof notes;
    summary = `Al passo ${i + 1} viene sfrattata la pagina ${st.victim}.`;
  }

  return {
    difficulty: d,
    stem,
    answer,
    distractors,
    notes,
    explanation: `Simulazione ${POLICY_NAME[policy]} con ${frames} frame:\n\n${table}\n\n${summary}`,
    sourceRef: 'Lez. 2.7',
  };
}

export const genRimpiazzo: Generator = (r, d) => renderRepl(genRepl(r, d), r, d);

// --- EAT -------------------------------------------------------------------------------------

function genEat(r: Rng, d: Difficulty): QuestionData {
  const tMemNs = r.pick([60, 80, 100, 120, 150, 200]);
  const tFaultMs = r.pick([4, 5, 6, 8, 10, 12]);
  const tFaultNs = toNs(tFaultMs, 'ms');
  const head = `Un sistema con memoria virtuale ha un tempo di accesso alla memoria di ${tMemNs} ns; servire un page fault richiede in media ${tFaultMs} ms.`;
  const model = 'EAT = p·t<sub>fault</sub> + (1 − p)·t<sub>M</sub>';

  if (d === 3) {
    const slow = r.pick([5, 10, 20, 25, 50]);
    const pMax = maxFaultRate(tMemNs, tFaultNs, slow / 100);
    const perM = pMax * 1e6;
    const stem = `${head} Si vuole che il tempo di accesso effettivo superi quello senza fault al più del ${slow} %.\n\nQual è la massima frequenza di page fault ammessa, espressa in fault ogni milione di accessi?`;
    const cands: Cand<number>[] = [
      {
        v: perM * 100,
        note: 'Hai usato la percentuale come se fosse già una frazione (manca /100).',
      },
      { v: perM / 1000, note: 'Hai contato 10⁹ ns per ogni ms invece di 10⁶.' },
      { v: perM * 1000, note: 'Hai convertito i ms in µs (×10³) invece che in ns (×10⁶).' },
      // Valori che a 2 decimali diventerebbero 0.00 non sono distrattori credibili.
    ].filter((c) => c.v >= 0.01);
    const o = numericOptions(
      perM,
      cands.map((c) => c.v),
      r,
      {
        decimals: 2,
        unit: 'per milione',
        step: Math.max(0.25, Math.round(perM * 0.15 * 4) / 4),
      },
    );
    const explanation = `${model}. Si impone EAT ≤ (1 + ${slow}/100)·${tMemNs} = ${fmt(tMemNs * (1 + slow / 100), 2)} ns, da cui p·(t<sub>fault</sub> − t<sub>M</sub>) ≤ ${fmt((tMemNs * slow) / 100, 2)} ns.\n\nCon t<sub>fault</sub> = ${tFaultMs} ms = ${tFaultNs} ns: p ≤ ${fmt((tMemNs * slow) / 100, 2)} / ${tFaultNs - tMemNs} = ${perM.toExponential(3)}, cioè ${fmt(perM, 2)} fault ogni milione di accessi.`;
    return {
      difficulty: d,
      stem,
      answer: o.answer,
      distractors: o.distractors,
      notes: o.values.map((v) => noteFor(cands, v, (a, b) => a === b)) as [
        string?,
        string?,
        string?,
      ],
      explanation,
      sourceRef: 'Lez. 2.7',
    };
  }

  // d1: "1 fault ogni N accessi"; d2: p in percentuale
  let p: number;
  let pText: string;
  let pNote: string;
  let pc = 0;
  if (d === 1) {
    const nAcc = r.pick([500, 1000, 2000, 2500, 5000, 10000]);
    p = pFromOneIn(nAcc);
    pText = `Si verifica in media un page fault ogni ${nAcc} accessi`;
    pNote = `p = 1/${nAcc} = ${p}`;
  } else {
    pc = r.pick([0.01, 0.02, 0.025, 0.04, 0.05, 0.08]);
    p = pFromPercent(pc);
    pText = `La frequenza di page fault è dello ${pc} % degli accessi`;
    pNote = `p = ${pc}/100 = ${p}`;
  }
  const ans = eat(p, tMemNs, tFaultNs);
  const stem = `${head} ${pText}.\n\nQual è il tempo di accesso effettivo (EAT)? Risposta in ns.`;
  const cands: Cand<number>[] = [
    {
      v: eat(p, tMemNs, tFaultMs),
      note: 'Hai usato il tempo di fault in ms senza convertirlo in ns.',
    },
    { v: eat(1 - p, tMemNs, tFaultNs), note: 'Hai scambiato p con 1 − p nella formula.' },
    { v: p * tFaultNs, note: 'Hai dimenticato il termine (1 − p)·t<sub>M</sub>.' },
    { v: eat(p, tMemNs, tFaultNs * 1e-3), note: 'Hai convertito i ms in µs invece che in ns.' },
    {
      v: tMemNs + p * tFaultNs,
      note: 'Hai sommato t<sub>M</sub> al termine di fault senza pesare con (1 − p).',
    },
  ];
  if (d === 2)
    cands.push({
      v: eat(pc, tMemNs, tFaultNs),
      note: 'Hai usato la percentuale come frazione (p = 0.05 invece di 0.0005).',
    });
  const o = numericOptions(
    ans,
    cands.map((c) => c.v),
    r,
    {
      decimals: 2,
      unit: 'ns',
      step: Math.max(1, Math.round(ans * 0.05)),
    },
  );
  const explanation = `${model}. ${pNote}; t<sub>fault</sub> = ${tFaultMs} ms = ${tFaultNs} ns.\n\nEAT = ${p}·${tFaultNs} + (1 − ${p})·${tMemNs} = ${fmt(p * tFaultNs, 2)} + ${fmt((1 - p) * tMemNs, 2)} = ${fmt(ans, 2)} ns.`;
  return {
    difficulty: d,
    stem,
    answer: o.answer,
    distractors: o.distractors,
    notes: o.values.map((v) => noteFor(cands, v, (a, b) => a === b)) as Notes,
    explanation,
    sourceRef: 'Lez. 2.7',
  };
}

export const genEatFault: Generator = (r, d) => genEat(r, d);

export const GENERATORS: Record<string, Generator> = {
  'vm.rimpiazzo': genRimpiazzo,
  'vm.eat': genEatFault,
};
