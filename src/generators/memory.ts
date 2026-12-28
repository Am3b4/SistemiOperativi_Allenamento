// Generatori della famiglia memoria (Lez. 2.4–2.5): rilocazione, allocazione contigua,
// segmentazione, paginazione. Risposte calcolate con `src/engine/memory.ts`.

import {
  KiB,
  allocate,
  allocateAt,
  allocateSequence,
  formatBytes,
  largestHole,
  linearTableBytes,
  log2Exact,
  numFrames,
  numPages,
  pageBits,
  toLogical,
  toPhysical,
  totalFree,
  translatePage,
  translateSegment,
  type FitPolicy,
  type Hole,
  type SegConfig,
} from '../engine/memory';
import {
  DISTRACTORS,
  type Difficulty,
  type Distractors,
  type Generator,
  type Notes,
  type QuestionData,
} from '../engine/question';
import type { Rng } from '../engine/rng';
import { mdTable } from './util';

// --- Utilità comuni --------------------------------------------------------------------------

interface Cand {
  t: string;
  n?: string;
}

const hexs = (n: number): string => `0x${n.toString(16).toUpperCase()}`;
const addrFmt = (hex: boolean) => (n: number) => (hex ? hexs(n) : String(n));
const OOB = 'Eccezione: indirizzo fuori dai limiti';

/** Primi 4 candidati distinti dalla risposta e tra loro; poi fallback mescolati. */
function choose(
  answer: string,
  cands: Cand[],
  fallbacks: string[],
  r: Rng,
): { distractors: Distractors; notes: Notes } {
  const seen = new Set([answer.trim().toLowerCase()]);
  const out: Cand[] = [];
  const push = (c: Cand) => {
    const k = c.t.trim().toLowerCase();
    if (!k || seen.has(k) || out.length >= DISTRACTORS) return;
    seen.add(k);
    out.push(c);
  };
  cands.forEach(push);
  r.shuffle(fallbacks).forEach((t) =>
    push({ t, n: 'Valore plausibile ma non ottenuto con il procedimento corretto.' }),
  );
  if (out.length < DISTRACTORS) throw new Error('Distrattori insufficienti');
  return {
    distractors: out.map((c) => c.t) as Distractors,
    notes: out.map((c) => c.n) as Notes,
  };
}

/** Candidati numerici (scarta negativi, non interi e non finiti). */
function nums(list: [number, string][], f: (n: number) => string): Cand[] {
  return list
    .filter(([v]) => Number.isFinite(v) && Number.isInteger(v) && v >= 0)
    .map(([v, n]) => ({ t: f(v), n }));
}

function around(ans: number, f: (n: number) => string, step: number): string[] {
  const out: string[] = [];
  for (let k = 1; k <= 8; k++) {
    if (ans + k * step >= 0) out.push(f(ans + k * step));
    if (ans - k * step >= 0) out.push(f(ans - k * step));
  }
  return out;
}

const finalize = (
  d: Difficulty,
  stem: string,
  answer: string,
  ch: ReturnType<typeof choose>,
  explanation: string,
  sourceRef: string,
): QuestionData => ({
  difficulty: d,
  stem,
  answer,
  distractors: ch.distractors,
  notes: ch.notes,
  explanation,
  sourceRef,
});

// --- mem.rilocazione -------------------------------------------------------------------------

export interface RelocSpec {
  dir: 'l2p' | 'p2l';
  base: number;
  bounds: number;
  input: number;
  hex: boolean;
}

export function solveReloc(s: RelocSpec): { ok: boolean; value: number } {
  const res =
    s.dir === 'l2p' ? toPhysical(s.base, s.bounds, s.input) : toLogical(s.base, s.bounds, s.input);
  return res.ok ? { ok: true, value: res.value } : { ok: false, value: 0 };
}

export function specReloc(r: Rng, d: Difficulty): RelocSpec {
  const hex = d >= 2 && r.chance(0.6);
  const base = hex || d > 1 ? r.int(4, 60) * 256 : r.int(2, 40) * 500;
  const bounds = hex || d > 1 ? r.int(3, 16) * 256 : r.int(3, 20) * 100;
  const dir = d === 1 || r.chance(0.5) ? 'l2p' : 'p2l';
  const oob = r.chance([0, 0.25, 0.5][d - 1]!);
  let l: number;
  if (!oob) l = r.chance(0.2) ? bounds - 1 : r.int(0, bounds - 1);
  else l = r.chance(0.5) ? bounds : bounds + r.int(1, Math.floor(bounds / 2));
  let input = l;
  if (dir === 'p2l') {
    input = oob
      ? r.chance(0.5)
        ? base - r.int(1, Math.min(base, 256))
        : base + bounds + r.int(0, 100)
      : base + l;
  }
  return { dir, base, bounds, input, hex };
}

export function buildReloc(s: RelocSpec, r: Rng, d: Difficulty): QuestionData {
  const f = addrFmt(s.hex);
  const sol = solveReloc(s);
  const answer = sol.ok ? f(sol.value) : OOB;
  const { base, bounds, input: x } = s;
  const step = s.hex || d > 1 ? 256 : 100;
  const wrongNums: [number, string][] = [];
  const extra: Cand[] = [];
  if (s.dir === 'l2p') {
    if (sol.ok) {
      wrongNums.push([x, 'Hai dimenticato di sommare la base.']);
      wrongNums.push([base - x, 'Hai sottratto l’indirizzo logico dalla base invece di sommarlo.']);
      extra.push({ t: OOB, n: `L’indirizzo logico è minore di bounds (${f(bounds)}): è valido.` });
    } else {
      wrongNums.push([base + x, 'Hai sommato la base senza controllare i bounds.']);
      wrongNums.push([x, 'Non è un indirizzo fisico valido: serve prima il controllo sui bounds.']);
      wrongNums.push([base + bounds, 'Questo è il primo indirizzo fuori dall’area del processo.']);
    }
  } else if (sol.ok) {
    wrongNums.push([x, 'Hai dimenticato di sottrarre la base.']);
    wrongNums.push([base + x, 'Hai sommato la base invece di sottrarla.']);
    extra.push({ t: OOB, n: `L’indirizzo fisico cade in [base, base+bounds): è valido.` });
  } else {
    wrongNums.push([
      x - base,
      'Hai sottratto la base senza verificare che il risultato sia < bounds.',
    ]);
    wrongNums.push([x, 'Hai lasciato l’indirizzo invariato senza controllare l’intervallo.']);
    wrongNums.push([
      base + bounds - x,
      'Calcolo senza senso: la distanza dal limite non è l’indirizzo logico.',
    ]);
  }
  const cands = [...nums(wrongNums, f), ...extra];
  const ch = choose(answer, cands, around(sol.ok ? sol.value : base + 1, f, step), r);
  const dirTxt =
    s.dir === 'l2p'
      ? `Qual è l’indirizzo fisico corrispondente all’indirizzo logico ${f(x)}?`
      : `Quale indirizzo logico corrisponde all’indirizzo fisico ${f(x)}?`;
  const stem =
    `Un processo usa la rilocazione dinamica con registri base e bounds: ` +
    `base = ${f(base)}, bounds = ${f(bounds)} (indirizzi in byte). ` +
    `Convenzione: un indirizzo logico L è valido se 0 ≤ L < bounds; in caso contrario la CPU solleva un’eccezione.\n\n` +
    `${dirTxt} Se l’accesso non è consentito, scegli l’eccezione.`;
  const expl = sol.ok
    ? s.dir === 'l2p'
      ? `${f(x)} < ${f(bounds)}, quindi è valido. Fisico = base + logico = ${f(base)} + ${f(x)} = ${f(sol.value)}.`
      : `Logico = fisico − base = ${f(x)} − ${f(base)} = ${f(sol.value)}, che è < bounds (${f(bounds)}): accesso valido.`
    : s.dir === 'l2p'
      ? `L = ${f(x)} ≥ bounds (${f(bounds)}): fuori limite, la MMU solleva un’eccezione senza calcolare l’indirizzo fisico.`
      : `L’indirizzo fisico ${f(x)} non cade in [${f(base)}, ${f(base + bounds)}): il logico corrispondente sarebbe fuori da [0, bounds).`;
  return finalize(d, stem, answer, ch, expl, 'Lez. 2.4');
}

export const genReloc: Generator = (r, d) => buildReloc(specReloc(r, d), r, d);

// --- mem.alloc -------------------------------------------------------------------------------

const POLICY_NAME: Record<FitPolicy, string> = {
  first: 'first-fit',
  best: 'best-fit',
  worst: 'worst-fit',
  next: 'next-fit',
};
const POLICY_RULE: Record<FitPolicy, string> = {
  first: 'il primo buco, in ordine di indirizzo, abbastanza grande',
  best: 'il buco più piccolo tra quelli abbastanza grandi',
  worst: 'il buco più grande',
  next: 'il primo buco abbastanza grande a partire da quello successivo all’ultima allocazione',
};
const ALL_POLICIES: FitPolicy[] = ['first', 'best', 'worst', 'next'];

export interface AllocSpec {
  mode: 'which' | 'seq' | 'largest';
  holes: Hole[];
  requests: number[];
  policy: FitPolicy;
}

function genHoles(r: Rng, n: number, maxSize: number): Hole[] {
  const holes: Hole[] = [];
  let pos = r.int(2, 12);
  for (let i = 0; i < n; i++) {
    const size = r.int(2, maxSize);
    holes.push({ start: pos, size });
    pos += size + r.int(2, 10);
  }
  return holes;
}

const outcomeKey = (h: Hole[], reqs: number[], p: FitPolicy) => {
  const s = allocateSequence(h, reqs, p);
  return JSON.stringify([s.addresses, s.holes]);
};

export function specAlloc(r: Rng, d: Difficulty): AllocSpec {
  const mode = (['which', 'seq', 'largest'] as const)[d - 1]!;
  const n = d + 3;
  const maxSize = [18, 22, 26][d - 1]!;
  const pols: FitPolicy[] = d === 1 ? ['first', 'best', 'worst'] : ALL_POLICIES;
  let best: AllocSpec | null = null;
  let bestScore = -1;
  for (let t = 0; t < 40; t++) {
    const holes = genHoles(r, n, maxSize);
    const sorted = holes.map((h) => h.size).sort((a, b) => a - b);
    const nReq = d === 1 ? 1 : d === 2 ? 2 : r.int(3, 4);
    const requests: number[] = [];
    for (let i = 0; i < nReq; i++) {
      // la prima richiesta entra sempre in almeno un buco
      const hi = i === 0 ? sorted[sorted.length - 1]! : Math.max(3, Math.floor(maxSize * 0.8));
      requests.push(r.int(2, Math.max(2, hi)));
    }
    const policy = r.pick(pols);
    const spec: AllocSpec = { mode, holes, requests, policy };
    const score = new Set(pols.map((p) => outcomeKey(holes, requests, p))).size;
    if (score > bestScore) {
      best = spec;
      bestScore = score;
    }
    if (score >= Math.min(3, pols.length)) break;
  }
  return best!;
}

const seqText = (addresses: (number | null)[]) =>
  addresses.map((a, i) => `R${i + 1} → ${a === null ? 'fallita' : `${a} KiB`}`).join(', ');

export function solveAlloc(s: AllocSpec): string {
  const seq = allocateSequence(s.holes, s.requests, s.policy);
  if (s.mode === 'which') {
    const res = allocate(s.holes, s.requests[0]!, s.policy);
    return holeLabel(s.holes, res.index);
  }
  if (s.mode === 'seq') return seqText(seq.addresses);
  return `${largestHole(seq.holes)} KiB`;
}

function holeLabel(holes: Hole[], i: number): string {
  return i < 0 ? 'Nessun buco è sufficiente' : `B${i + 1} (inizio ${holes[i]!.start} KiB)`;
}

export function buildAlloc(s: AllocSpec, r: Rng, d: Difficulty): QuestionData {
  const { holes, requests, policy } = s;
  const table = mdTable(
    ['Buco', 'Inizio (KiB)', 'Dimensione (KiB)'],
    holes.map((h, i) => [`B${i + 1}`, h.start, h.size]),
  );
  const conv =
    `Convenzioni: il blocco è preso dall’inizio del buco scelto e il residuo resta nella stessa posizione; ` +
    `a parità di dimensione vince il buco con indirizzo minore; una richiesta che non entra in nessun buco fallisce e viene ignorata. ` +
    `Nel next-fit la ricerca riparte dal buco successivo a quello usato per ultimo (circolarmente); se non c’è stata alcuna allocazione, parte da B1.`;
  const answer = solveAlloc(s);
  const others = ALL_POLICIES.filter((p) => p !== policy);
  let stem: string;
  let cands: Cand[] = [];
  let fallbacks: string[] = [];
  let expl: string;

  if (s.mode === 'which') {
    const q = requests[0]!;
    const picks = (p: FitPolicy) => allocate(holes, q, p);
    stem = `Lista dei buchi liberi (memoria contigua, unità KiB):\n\n${table}\n\n${conv}\n\nUna richiesta di **${q} KiB** è gestita con **${POLICY_NAME[policy]}**. Quale buco viene scelto?`;
    cands = others
      .filter((p) => p !== 'next')
      .map((p) => ({
        t: holeLabel(holes, picks(p).index),
        n: `Questo è il buco scelto da ${POLICY_NAME[p]}, non da ${POLICY_NAME[policy]}.`,
      }));
    fallbacks = [...holes.map((_, i) => holeLabel(holes, i)), holeLabel(holes, -1)];
    const res = picks(policy);
    expl = `${POLICY_NAME[policy]} sceglie ${POLICY_RULE[policy]}. Buchi con almeno ${q} KiB: ${
      holes
        .map((h, i) => (h.size >= q ? `B${i + 1} (${h.size})` : null))
        .filter(Boolean)
        .join(', ') || 'nessuno'
    }. Scelto: ${holeLabel(holes, res.index)}.`;
  } else if (s.mode === 'seq') {
    stem = `Lista dei buchi liberi (unità KiB):\n\n${table}\n\n${conv}\n\nArrivano in ordine le richieste ${requests
      .map((q, i) => `R${i + 1} = ${q} KiB`)
      .join(
        ', ',
      )}, gestite con **${POLICY_NAME[policy]}**. A quale indirizzo iniziale viene allocata ciascuna?`;
    cands = others.map((p) => ({
      t: seqText(allocateSequence(holes, requests, p).addresses),
      n: `Sequenza ottenuta con ${POLICY_NAME[p]}, non con ${POLICY_NAME[policy]}.`,
    }));
    for (let j = 0; j < holes.length; j++) {
      const first = allocateAt(holes, requests[0]!, j);
      if (first.index < 0) continue;
      for (const p of ALL_POLICIES) {
        const rest = allocateSequence(first.holes, requests.slice(1), p);
        fallbacks.push(seqText([first.address, ...rest.addresses]));
      }
    }
    for (const a1 of holes) {
      for (const a2 of holes) {
        if (requests.length === 2) fallbacks.push(seqText([a1.start, a2.start]));
        else fallbacks.push(seqText([a1.start, ...requests.slice(1).map(() => a2.start)]));
      }
    }
    let cur = holes;
    let last = -1;
    const steps: string[] = [];
    requests.forEach((q, i) => {
      const res = allocate(cur, q, policy, last);
      steps.push(
        res.index < 0
          ? `R${i + 1} (${q}): nessun buco sufficiente`
          : `R${i + 1} (${q}): buco all’indirizzo ${res.address}`,
      );
      if (res.index >= 0) {
        last = res.holes.length < cur.length ? res.index - 1 : res.index;
        cur = res.holes;
      }
    });
    expl = `${POLICY_NAME[policy]}: ${POLICY_RULE[policy]}. ${steps.join('; ')}. Il residuo di ogni buco resta in posizione e viene riusato dalle richieste successive.`;
  } else {
    const seq = allocateSequence(holes, requests, policy);
    stem = `Lista dei buchi liberi (unità KiB):\n\n${table}\n\n${conv}\n\nArrivano in ordine le richieste ${requests
      .map((q, i) => `R${i + 1} = ${q} KiB`)
      .join(
        ', ',
      )}, gestite con **${POLICY_NAME[policy]}**. Al termine, quanto è grande il **buco libero più grande**?`;
    const f = (n: number) => `${n} KiB`;
    cands = [
      ...nums(
        others.map(
          (p) =>
            [
              largestHole(allocateSequence(holes, requests, p).holes),
              `Risultato di ${POLICY_NAME[p]}, non di ${POLICY_NAME[policy]}.`,
            ] as [number, string],
        ),
        f,
      ),
      ...nums(
        [
          [
            totalFree(seq.holes),
            'Questa è la memoria libera totale, non il buco più grande: la differenza è frammentazione esterna.',
          ],
        ],
        f,
      ),
      ...nums([[largestHole(holes), 'Questo è il buco più grande prima delle allocazioni.']], f),
    ];
    fallbacks = around(largestHole(seq.holes), f, 1);
    expl = `Si applicano le richieste in ordine con ${POLICY_NAME[policy]} (indirizzi: ${seqText(seq.addresses)}). Buchi finali: ${
      seq.holes.map((h) => h.size).join(', ') || 'nessuno'
    } KiB; il più grande è ${largestHole(seq.holes)} KiB, su ${totalFree(seq.holes)} KiB liberi in totale.`;
  }
  return finalize(d, stem, answer, choose(answer, cands, fallbacks, r), expl, 'Lez. 2.4');
}

export const genAlloc: Generator = (r, d) => buildAlloc(specAlloc(r, d), r, d);

// --- seg.traduzione --------------------------------------------------------------------------

export interface SegSpec {
  cfg: SegConfig;
  vaddr: number;
  hex: boolean;
}

export function solveSeg(s: SegSpec): { ok: boolean; physical: number } {
  const res = translateSegment(s.cfg, s.vaddr);
  return res.ok ? { ok: true, physical: res.physical } : { ok: false, physical: 0 };
}

const SEG_NAME = ['code', 'heap', 'stack'];
const FAULT = 'Segmentation fault';

export function specSeg(r: Rng, d: Difficulty): SegSpec {
  const addrBits = [13, 14, 15][d - 1]!;
  const segBits = 2;
  const maxSize = 2 ** (addrBits - segBits);
  const unit = 256;
  const slots = r.shuffle([0, 1, 2, 3, 4, 5, 6, 7]);
  const segments: SegConfig['segments'] = {};
  for (let i = 0; i < 3; i++) {
    const size = r.int(Math.floor(maxSize / unit / 4), Math.floor((maxSize / unit) * 0.75)) * unit;
    const slotStart = slots[i]! * maxSize;
    const growsDown = i === 2;
    const base = growsDown
      ? slotStart + r.int(size / unit, maxSize / unit) * unit
      : slotStart + r.int(0, (maxSize - size) / unit) * unit;
    segments[i] = { base, size, growsDown };
  }
  const cfg: SegConfig = { addrBits, segBits, segments };
  const seg = d === 1 ? r.int(0, 1) : r.int(0, 2);
  const valid = r.chance([0.8, 0.7, 0.55][d - 1]!);
  let vaddr: number;
  if (d === 3 && r.chance(0.1)) {
    vaddr = 3 * maxSize + r.int(0, maxSize - 1);
  } else {
    const sg = segments[seg]!;
    let off: number;
    if (sg.growsDown) {
      off = valid ? r.int(maxSize - sg.size, maxSize - 1) : r.int(0, maxSize - sg.size - 1);
    } else {
      off = valid ? r.int(0, sg.size - 1) : r.int(sg.size, maxSize - 1);
    }
    vaddr = seg * maxSize + off;
  }
  return { cfg, vaddr, hex: d === 3 };
}

export function buildSeg(s: SegSpec, r: Rng, d: Difficulty): QuestionData {
  const { cfg, vaddr } = s;
  const f = addrFmt(s.hex);
  const maxSize = 2 ** (cfg.addrBits - cfg.segBits);
  const offBits = cfg.addrBits - cfg.segBits;
  const sol = solveSeg(s);
  const answer = sol.ok ? f(sol.physical) : FAULT;
  const t = translateSegment(cfg, vaddr);
  const segN = t.segment;
  const off = t.offset;
  const sg = cfg.segments[segN];
  const table = mdTable(
    ['Segmento', 'Bit alti', 'Base', 'Dimensione', 'Crescita'],
    [0, 1, 2].map((i) => [
      SEG_NAME[i]!,
      i.toString(2).padStart(cfg.segBits, '0'),
      f(cfg.segments[i]!.base),
      cfg.segments[i]!.size,
      cfg.segments[i]!.growsDown ? 'verso il basso' : 'verso l’alto',
    ]),
  );
  const bin = vaddr.toString(2).padStart(cfg.addrBits, '0');
  const stem =
    `Indirizzi virtuali a ${cfg.addrBits} bit; i ${cfg.segBits} bit più alti selezionano il segmento ` +
    `(00 code, 01 heap, 10 stack, 11 non usato), i restanti ${offBits} bit sono l’offset (dimensione massima di un segmento: ${maxSize} byte). ` +
    `Basi in byte (${s.hex ? 'esadecimale' : 'decimale'}), dimensioni in byte decimali.\n\n${table}\n\n` +
    `Convenzioni: per code e heap fisico = base + offset, valido se offset < dimensione. Lo stack cresce verso il basso e la sua base è l’estremo superiore (escluso) della regione: ` +
    `si calcola l’offset negativo (offset − ${maxSize}), valido se il suo modulo è ≤ dimensione, e fisico = base + offset negativo. Un accesso non valido causa segmentation fault.\n\n` +
    `Qual è l’indirizzo fisico di ${f(vaddr)} (= ${bin} in binario)?`;

  const wrong: [number, string][] = [];
  const extra: Cand[] = [];
  if (sg) {
    if (sol.ok) {
      wrong.push([off, 'Hai usato il solo offset senza sommare la base.']);
      if (sg.growsDown) {
        wrong.push([
          sg.base + off,
          'Hai trattato lo stack come se crescesse verso l’alto (base + offset).',
        ]);
        wrong.push([
          sg.base - sg.size + off,
          'Hai preso l’offset dall’estremo inferiore della regione: lo stack usa l’offset negativo rispetto alla base.',
        ]);
        wrong.push([
          sg.base - off,
          'Hai sottratto l’offset (positivo) dalla base invece di usare offset − dimensione massima.',
        ]);
      } else {
        wrong.push([
          sg.base + vaddr,
          'Non hai isolato l’offset: i bit del segmento vanno rimossi.',
        ]);
        wrong.push([sg.base + off + 1, 'Errore di uno nel calcolo di base + offset.']);
        wrong.push([sg.base + sg.size - off, 'Hai contato l’offset dalla fine del segmento.']);
      }
      extra.push({ t: FAULT, n: 'L’accesso rientra nei limiti del segmento: non c’è fault.' });
    } else {
      const unchecked = sg.growsDown ? sg.base + off - maxSize : sg.base + off;
      wrong.push([unchecked, 'Hai tradotto senza controllare i limiti del segmento.']);
      wrong.push([sg.base + off, 'Indirizzo calcolato ignorando il controllo dei limiti.']);
      wrong.push([
        off,
        'Il solo offset non è un indirizzo fisico, e l’accesso è comunque fuori limite.',
      ]);
    }
  } else {
    wrong.push([off, 'Il segmento 11 non è definito: non esiste alcuna traduzione.']);
    wrong.push([cfg.segments[2]!.base + off, 'Il segmento 11 non è lo stack (10).']);
    wrong.push([cfg.segments[1]!.base + off, 'Il segmento 11 non è l’heap (01).']);
  }
  const ch = choose(
    answer,
    [...nums(wrong, f), ...extra],
    around(sol.ok ? sol.physical : 1024, f, 256),
    r,
  );
  const sname = SEG_NAME[segN] ?? 'non usato';
  let expl = `Bit alti ${bin.slice(0, cfg.segBits)} → segmento ${segN} (${sname}); offset = ${bin.slice(cfg.segBits)}₂ = ${off}. `;
  if (!sg) expl += 'Il segmento 11 non è definito: segmentation fault.';
  else if (sg.growsDown) {
    const neg = off - maxSize;
    expl += `Stack: offset negativo = ${off} − ${maxSize} = ${neg}; |${neg}| ${sol.ok ? '≤' : '>'} dimensione (${sg.size}). ${
      sol.ok
        ? `Fisico = ${f(sg.base)} + (${neg}) = ${f(sol.physical)}.`
        : 'Fuori limite: segmentation fault.'
    }`;
  } else {
    expl += `${off} ${sol.ok ? '<' : '≥'} dimensione (${sg.size}). ${
      sol.ok
        ? `Fisico = ${f(sg.base)} + ${off} = ${f(sol.physical)}.`
        : 'Fuori limite: segmentation fault.'
    }`;
  }
  return finalize(d, stem, answer, ch, expl, 'Lez. 2.5');
}

export const genSeg: Generator = (r, d) => buildSeg(specSeg(r, d), r, d);

// --- pag.indirizzo ---------------------------------------------------------------------------

export interface PagSpec {
  mode: 'vpnoff' | 'phys';
  pageSize: number;
  vaddr: number;
  table: Record<number, number | null>;
  hex: boolean;
  /** Dimensione mostrata nel testo (es. "4 KiB"). */
  label: string;
}

export function solvePag(s: PagSpec): string {
  const t = translatePage(s.vaddr, s.pageSize, s.table);
  const f = addrFmt(s.hex);
  if (s.mode === 'vpnoff') return `VPN = ${t.vpn}, offset = ${t.offset}`;
  return f(t.physical!);
}

export function specPag(r: Rng, d: Difficulty): PagSpec {
  const pow2 = d < 3;
  const pageSize = pow2
    ? r.pick([256, 512, 1024, 2048, 4096])
    : r.pick([600, 750, 1000, 1200, 1500]);
  const label = pow2 ? formatBytes(pageSize) : `${pageSize} byte`;
  const hex = d === 2;
  const nPages = 6;
  const frames = r.shuffle([...Array(16).keys()].map((x) => x + 1)).slice(0, nPages);
  const table: Record<number, number | null> = {};
  for (let v = 0; v < nPages; v++) table[v] = frames[v]!;
  const vpn = r.int(0, nPages - 1);
  const offset = r.int(1, pageSize - 1);
  return {
    mode: d === 1 ? 'vpnoff' : 'phys',
    pageSize,
    vaddr: vpn * pageSize + offset,
    table,
    hex,
    label,
  };
}

export function buildPag(s: PagSpec, r: Rng, d: Difficulty): QuestionData {
  const f = addrFmt(s.hex);
  const { pageSize: P, vaddr } = s;
  const t = translatePage(vaddr, P, s.table);
  const answer = solvePag(s);
  const kb = P === 1024 || P === 2048 || P === 4096 ? (P / 1024) * 1000 : null;
  const pretty = (v: number, o: number) => `VPN = ${v}, offset = ${o}`;
  let cands: Cand[];
  let fallbacks: string[];
  let stem: string;
  const sizeTxt = s.hex || d === 1 ? `${s.label} (${P} byte)` : s.label;
  if (s.mode === 'vpnoff') {
    stem =
      `Un sistema usa pagine da ${sizeTxt}. Un processo genera l’indirizzo virtuale ${f(vaddr)}. ` +
      `Convenzione: VPN = indirizzo div dimensione pagina, offset = indirizzo mod dimensione pagina.\n\nQuali sono VPN e offset?`;
    const alt = (n: number) => pretty(Math.floor(vaddr / n), vaddr % n);
    cands = [
      { t: pretty(t.offset, t.vpn), n: 'Hai scambiato VPN e offset.' },
      ...(kb ? [{ t: alt(kb), n: 'Hai usato 1 KB = 1000 byte invece di 1 KiB = 1024 byte.' }] : []),
      { t: pretty(t.vpn + 1, t.offset), n: 'Hai numerato le pagine da 1 invece che da 0.' },
      { t: pretty(t.vpn, P - t.offset), n: 'Hai misurato l’offset dalla fine della pagina.' },
    ];
    fallbacks = [
      pretty(t.vpn, t.offset + 1),
      pretty(Math.max(0, t.vpn - 1), t.offset),
      pretty(t.vpn * 2, t.offset),
      pretty(t.vpn, t.offset + 2),
      pretty(t.vpn + 1, t.offset + 1),
      pretty(t.vpn + 2, t.offset),
    ];
  } else {
    const tbl = mdTable(
      ['VPN', 'Frame'],
      Object.entries(s.table).map(([v, fr]) => [v, fr as number]),
    );
    stem =
      `Un sistema usa pagine da ${sizeTxt}${isPowerOf2(P) ? '' : ' (non è una potenza di 2: servono divisione e resto, non maschere di bit)'}. ` +
      `Page table del processo (frame numerati da 0, dimensione del frame = dimensione della pagina):\n\n${tbl}\n\n` +
      `Convenzione: VPN = indirizzo div pagina, offset = indirizzo mod pagina, fisico = frame · pagina + offset.\n\n` +
      `Qual è l’indirizzo fisico corrispondente all’indirizzo virtuale ${f(vaddr)}?`;
    const fr = t.frame!;
    const wrong: [number, string][] = [
      [vaddr, 'Hai lasciato l’indirizzo virtuale senza consultare la page table.'],
      [
        fr + t.offset,
        'Hai sommato il numero di frame senza moltiplicarlo per la dimensione della pagina.',
      ],
      [fr * P, 'Hai dimenticato di sommare l’offset.'],
      [fr * P + t.vpn, 'Hai sommato la VPN al posto dell’offset.'],
      [t.offset * P + fr, 'Hai scambiato offset e frame.'],
    ];
    if (kb)
      wrong.splice(2, 0, [
        fr * kb + (vaddr % kb),
        'Hai usato 1 KB = 1000 byte invece di 1 KiB = 1024 byte.',
      ]);
    cands = nums(wrong, f);
    fallbacks = around(t.physical!, f, P === 1000 ? 100 : 64);
  }
  const ch = choose(answer, cands, fallbacks, r);
  const expl =
    s.mode === 'vpnoff'
      ? `VPN = ${vaddr} div ${P} = ${t.vpn}; offset = ${vaddr} mod ${P} = ${t.offset} (controllo: ${t.vpn}·${P} + ${t.offset} = ${vaddr}).`
      : `VPN = ${vaddr} div ${P} = ${t.vpn}; offset = ${vaddr} mod ${P} = ${t.offset}. Dalla tabella la pagina ${t.vpn} sta nel frame ${t.frame}: fisico = ${t.frame}·${P} + ${t.offset} = ${t.physical}${s.hex ? ` = ${hexs(t.physical!)}` : ''}.`;
  return finalize(d, stem, answer, ch, expl, 'Lez. 2.5');
}

const isPowerOf2 = (n: number) => log2Exact(n) !== null;

export const genPag: Generator = (r, d) => buildPag(specPag(r, d), r, d);

// --- pag.dimensioni --------------------------------------------------------------------------

export interface DimSpec {
  mode: 'bits' | 'pages' | 'frames' | 'table' | 'tableN';
  addrBits: number;
  pageSize: number;
  pteSize: number;
  physBytes: number;
  /** Per `bits`: chiede i bit di VPN (true) o di offset (false). */
  askVpn: boolean;
  nProc: number;
}

const fmtPow = (n: number): string => {
  const l = log2Exact(n);
  return l !== null && n >= 65536 ? `2^${l}` : String(n);
};

export function solveDim(s: DimSpec): string {
  const pb = pageBits(s.addrBits, s.pageSize);
  switch (s.mode) {
    case 'bits':
      return `${s.askVpn ? pb.vpnBits : pb.offsetBits} bit`;
    case 'pages':
      return fmtPow(numPages(2 ** s.addrBits, s.pageSize));
    case 'frames':
      return fmtPow(numFrames(s.physBytes, s.pageSize));
    case 'table':
      return formatBytes(linearTableBytes(s.addrBits, s.pageSize, s.pteSize));
    case 'tableN':
      return formatBytes(s.nProc * linearTableBytes(s.addrBits, s.pageSize, s.pteSize));
  }
}

export function specDim(r: Rng, d: Difficulty): DimSpec {
  const mode = (
    d === 1 ? ['bits'] : d === 2 ? ['pages', 'frames', 'table'] : ['table', 'tableN', 'tableN']
  )[r.int(0, d === 1 ? 0 : 2)] as DimSpec['mode'];
  const addrBits =
    d === 1 ? r.pick([16, 20, 24, 32]) : d === 2 ? r.pick([24, 28, 32]) : r.pick([36, 40, 44, 48]);
  const pageSize = (d === 3 ? r.pick([4, 8, 16, 64]) : r.pick([1, 2, 4, 8])) * KiB;
  return {
    mode,
    addrBits,
    pageSize,
    pteSize: r.pick([4, 8]),
    physBytes: 2 ** r.int(26, 34),
    askVpn: r.chance(0.5),
    nProc: r.pick([4, 8, 10, 16, 32]),
  };
}

export function buildDim(s: DimSpec, r: Rng, d: Difficulty): QuestionData {
  const { addrBits: A, pageSize: P, pteSize: E } = s;
  const pb = pageBits(A, P);
  const answer = solveDim(s);
  const space = formatBytes(2 ** A);
  const pageTxt = formatBytes(P);
  const base = `Indirizzi virtuali di ${A} bit, byte-addressable (spazio di ${space}), pagine da ${pageTxt}.`;
  let stem: string;
  let cands: Cand[] = [];
  let fallbacks: string[] = [];
  let expl: string;
  if (s.mode === 'bits') {
    const f = (n: number) => `${n} bit`;
    stem = `${base} Quanti bit ha ${s.askVpn ? 'il numero di pagina virtuale (VPN)' : 'l’offset'}?`;
    const right = s.askVpn ? pb.vpnBits : pb.offsetBits;
    const other = s.askVpn ? pb.offsetBits : pb.vpnBits;
    cands = nums(
      [
        [
          other,
          s.askVpn
            ? 'Questi sono i bit di offset: hai scambiato VPN e offset.'
            : 'Questi sono i bit di VPN: hai scambiato offset e VPN.',
        ],
        [A, 'Sono tutti i bit dell’indirizzo, non una sola parte.'],
        [right + 1, 'Errore di uno su log2 della dimensione della pagina.'],
        [right - 1, 'Errore di uno su log2 della dimensione della pagina.'],
      ],
      f,
    );
    fallbacks = around(right, f, 1);
    expl = `Offset = log2(${P}) = ${pb.offsetBits} bit; VPN = ${A} − ${pb.offsetBits} = ${pb.vpnBits} bit.`;
  } else if (s.mode === 'pages') {
    stem = `${base} Quante pagine ha lo spazio di indirizzamento virtuale (quante entry ha la page table lineare)?`;
    cands = [
      {
        t: fmtPow(2 ** pb.offsetBits),
        n: 'Questo è il numero di byte per pagina, non il numero di pagine.',
      },
      {
        t: fmtPow(2 ** A),
        n: 'Sono i byte dello spazio virtuale: non hai diviso per la dimensione della pagina.',
      },
      { t: fmtPow(2 ** (pb.vpnBits + 1)), n: 'Hai sbagliato di un bit il calcolo di 2^VPN.' },
      { t: fmtPow(2 ** (pb.vpnBits - 1)), n: 'Hai sbagliato di un bit il calcolo di 2^VPN.' },
    ];
    fallbacks = [2, 4, 8, 16].map((k) => fmtPow(2 ** (pb.vpnBits + k)));
    expl = `Pagine = 2^${A} / ${P} = 2^${A} / 2^${pb.offsetBits} = 2^${pb.vpnBits} = ${2 ** pb.vpnBits}.`;
  } else if (s.mode === 'frames') {
    const nf = numFrames(s.physBytes, P);
    stem = `La memoria fisica è di ${formatBytes(s.physBytes)} e le pagine (e i frame) sono da ${pageTxt}. Quanti frame ci sono?`;
    cands = [
      {
        t: fmtPow(numPages(2 ** A, P)),
        n: `Questo è il numero di pagine virtuali (spazio di ${space}), non di frame fisici.`,
      },
      { t: fmtPow(nf * 2), n: 'Errore di un fattore 2 nella divisione.' },
      { t: fmtPow(Math.max(1, nf / 2)), n: 'Errore di un fattore 2 nella divisione.' },
      {
        t: fmtPow(s.physBytes),
        n: 'Sono i byte di memoria fisica: manca la divisione per la dimensione del frame.',
      },
    ];
    fallbacks = [4, 8, 16].map((k) => fmtPow(nf * k));
    expl = `Frame = ${formatBytes(s.physBytes)} / ${pageTxt} = ${nf}${log2Exact(nf) !== null ? ` = 2^${log2Exact(nf)}` : ''}.`;
  } else {
    const n = s.mode === 'tableN' ? s.nProc : 1;
    const one = linearTableBytes(A, P, E);
    const total = n * one;
    const procTxt =
      n > 1
        ? `Ci sono ${n} processi, ciascuno con la propria page table lineare. Qual è la memoria totale occupata dalle page table?`
        : 'Qual è la dimensione della page table lineare di un processo?';
    stem = `${base} Ogni PTE occupa ${E} byte. ${procTxt}`;
    const sz = (v: number) => formatBytes(v);
    const pagesN = numPages(2 ** A, P);
    cands = [
      {
        t: sz(n * pagesN),
        n: 'Hai contato 1 byte per entry: manca la moltiplicazione per la dimensione della PTE.',
      },
      // (Niente distrattore «stesso valore in MB decimali»: sarebbe un'altra risposta corretta.)
      ...(n > 1
        ? [
            {
              t: sz(one),
              n: 'È la page table di un solo processo: va moltiplicata per il numero di processi.',
            },
          ]
        : []),
      {
        t: sz(n * 2 ** pb.offsetBits * E),
        n: 'Hai usato 2^(bit di offset) come numero di entry invece di 2^(bit di VPN).',
      },
      {
        t: sz(n * (2 ** A / E)),
        n: 'Hai diviso lo spazio virtuale per la PTE invece che per la pagina.',
      },
      ...(n > 1 ? [{ t: sz(one), n: 'Questa è la tabella di un solo processo.' }] : []),
      { t: sz(total * 2), n: 'Fattore 2 di troppo (PTE di dimensione sbagliata).' },
      { t: sz(total / 2), n: 'Fattore 2 in meno (PTE di dimensione sbagliata).' },
    ];
    fallbacks = [4, 8, 16, 1 / 4, 1 / 8].map((k) => sz(total * k)).filter((x) => !x.includes('.'));
    expl = `Entry = 2^${A} / ${P} = 2^${pb.vpnBits}; tabella = 2^${pb.vpnBits} · ${E} B = ${sz(one)}${
      n > 1 ? `; per ${n} processi: ${n} · ${sz(one)} = ${sz(total)}` : ''
    }.`;
  }
  return finalize(d, stem, answer, choose(answer, cands, fallbacks, r), expl, 'Lez. 2.5');
}

export const genDim: Generator = (r, d) => buildDim(specDim(r, d), r, d);

export const GENERATORS: Record<string, Generator> = {
  'mem.rilocazione': genReloc,
  'mem.alloc': genAlloc,
  'seg.traduzione': genSeg,
  'pag.indirizzo': genPag,
  'pag.dimensioni': genDim,
};
