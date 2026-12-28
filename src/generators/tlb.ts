// Generatori Lez. 2.6: EMAT con TLB, page table multilivello, hit/miss TLB su un array.
// Risposte dal motore (`src/engine/tlb.ts`); distrattori da errori tipici con nota.

import type { Difficulty, Distractors, Generator, Notes } from '../engine/question';
import type { Rng } from '../engine/rng';
import {
  emat,
  ematHit,
  ematMiss,
  hitRateFor,
  linearTableBytes,
  multiLevelUsage,
  ptGeometry,
  simulateArray,
  type ArrayAccess,
} from '../engine/tlb';
import { fmt, numericOptions, pickDistractors } from './util';

interface Cand {
  v: number;
  note: string;
}
interface TCand {
  v: string;
  note: string;
}

const GENERIC_NOTE = 'Valore vicino ma non ottenuto applicando le convenzioni date.';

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
    (v) => cands.find((c) => Math.abs(c.v - v) < 1e-9)?.note ?? GENERIC_NOTE,
  ) as Notes;
  return { answer: o.answer, distractors: o.distractors, notes };
}

function textWithNotes(
  answer: string,
  cands: TCand[],
  fallbacks: string[],
  r: Rng,
): { answer: string; distractors: Distractors; notes: Notes } {
  const ds = pickDistractors(
    answer,
    cands.map((c) => c.v),
    fallbacks,
    r,
  );
  const notes = ds.map((d) => cands.find((c) => c.v === d)?.note ?? GENERIC_NOTE) as Notes;
  return { answer, distractors: ds, notes };
}

/** Byte nell'unità binaria più grande che li divide esattamente. */
export function formatBytes(b: number): string {
  const units = ['B', 'KiB', 'MiB', 'GiB', 'TiB', 'PiB'];
  let k = 0;
  let x = b;
  while (k < units.length - 1 && x >= 1024 && x % 1024 === 0) {
    x /= 1024;
    k++;
  }
  return `${x} ${units[k]}`;
}

const SRC = 'Lez. 2.6';

// ───────────────────────────── tlb.emat ─────────────────────────────

export interface EmatCase {
  tTlb: number;
  tMem: number;
  /** Hit rate in percentuale intera. */
  hPct: number;
  levels: number;
  ask: 'emat' | 'hit-rate';
}

export function ematCase(r: Rng, d: Difficulty): EmatCase {
  const tTlb = r.pick([1, 2, 4, 5, 10, 15, 20]);
  const tMem = r.pick([50, 60, 80, 100, 120, 150, 200]);
  const hPct = r.pick([70, 75, 80, 85, 90, 92, 95, 96, 98, 99]);
  if (d === 1) return { tTlb, tMem, hPct, levels: 1, ask: 'emat' };
  if (d === 2) return { tTlb, tMem, hPct, levels: r.pick([2, 3]), ask: 'emat' };
  return {
    tTlb,
    tMem,
    hPct,
    levels: r.pick([2, 3, 4]),
    ask: r.chance(0.5) ? 'emat' : 'hit-rate',
  };
}

const sub = (s: string) => `t<sub>${s}</sub>`;

export const genEmat: Generator = (r, d) => {
  const c = ematCase(r, d);
  const { tTlb, tMem, levels: L } = c;
  const h = c.hPct / 100;
  const hit = ematHit(tTlb, tMem);
  const miss = ematMiss(tTlb, tMem, L);
  const value = emat(h, tTlb, tMem, L);
  const levelsText =
    L === 1 ? 'una page table a **un solo livello**' : `una page table a **${L} livelli**`;
  const conv =
    `Convenzioni: la TLB si consulta sempre prima (${sub('TLB')}), poi in caso di miss si leggono ` +
    `${L} ${L === 1 ? 'entry' : 'entry (una per livello)'} della page table in RAM (1 accesso ciascuna) e infine il dato (1 accesso); ` +
    `nessun page fault, l'aggiornamento della TLB non costa tempo.`;
  const base = { difficulty: d, sourceRef: SRC } as const;

  if (c.ask === 'emat') {
    const cands: Cand[] = [
      {
        v: h * hit + (1 - h) * (tTlb + L * tMem),
        note: `Al miss conta solo ${L} ${L === 1 ? 'accesso' : 'accessi'}: dimentica l'accesso al dato.`,
      },
      {
        v: h * tMem + (1 - h) * (L + 1) * tMem,
        note: 'Dimentica il tempo di ricerca nella TLB.',
      },
      { v: (1 - h) * hit + h * miss, note: 'Scambia h e 1−h.' },
      {
        v: h * tMem + (1 - h) * miss,
        note: 'Somma la ricerca nella TLB solo quando va in miss.',
      },
    ];
    if (L > 1)
      cands.unshift({
        v: emat(h, tTlb, tMem, 1),
        note: 'Usa la formula a un solo livello (2 accessi al miss) ignorando i livelli aggiuntivi.',
      });
    else cands.push({ v: h * hit + (1 - h) * (tTlb + 3 * tMem), note: 'Conta 3 accessi al miss.' });
    const o = numWithNotes(value, cands, r, { unit: 'ns' });
    return {
      ...base,
      stem:
        `Un sistema usa paging con ${levelsText} in memoria principale e una TLB. ` +
        `${sub('TLB')} = ${tTlb} ns, ${sub('M')} = ${tMem} ns, hit rate della TLB h = ${c.hPct}%.\n\n` +
        `${conv}\n\nQual è il tempo di accesso effettivo (EMAT)?`,
      answer: o.answer,
      distractors: o.distractors,
      notes: o.notes,
      explanation:
        `Hit: ${sub('TLB')} + ${sub('M')} = ${tTlb} + ${tMem} = ${hit} ns. ` +
        `Miss: ${sub('TLB')} + ${L + 1}·${sub('M')} = ${tTlb} + ${(L + 1) * tMem} = ${miss} ns. ` +
        `EMAT = ${fmt(h, 2)}·${hit} + ${fmt(1 - h, 2)}·${miss} = ${fmt(value, 2)} ns.`,
    };
  }

  // hit rate necessario per un EMAT obiettivo (costruito da una percentuale intera: esatto)
  const target = Math.round(value * 100) / 100;
  const hReq = hitRateFor(target, tTlb, tMem, L);
  const pReq = Math.round(hReq * 100);
  const inRange = (v: number) => v >= 0 && v <= 100;
  const noTlb = ((L + 1) * tMem - target) / (L * tMem);
  const oneLevel = hitRateFor(target, tTlb, tMem, 1);
  const cands: Cand[] = [
    { v: 100 - pReq, note: "Calcola 1−h, cioè il miss rate, invece dell'hit rate." },
    { v: noTlb * 100, note: 'Dimentica il tempo di ricerca nella TLB.' },
    { v: oneLevel * 100, note: 'Usa la formula a un solo livello (2 accessi al miss).' },
    { v: pReq + 5, note: 'Valore arbitrario non coerente con la formula.' },
  ].filter((x) => inRange(x.v));
  const o = numWithNotes(pReq, cands, r, { unit: '%', decimals: 2 });
  return {
    ...base,
    stem:
      `Un sistema usa paging con ${levelsText} in memoria principale e una TLB. ` +
      `${sub('TLB')} = ${tTlb} ns, ${sub('M')} = ${tMem} ns.\n\n${conv}\n\n` +
      `Si vuole un EMAT di ${fmt(target, 2)} ns. Quale hit rate serve alla TLB?`,
    answer: o.answer,
    distractors: o.distractors,
    notes: o.notes,
    explanation:
      `Hit = ${hit} ns, miss = ${miss} ns. Da EMAT = h·${hit} + (1−h)·${miss} segue ` +
      `h = (${miss} − ${fmt(target, 2)}) / (${miss} − ${hit}) = ${fmt(hReq, 4)} ≈ ${pReq}%.`,
  };
};

// ───────────────────────────── tlb.multilivello ─────────────────────────────

export type MultiAsk = 'levels' | 'top-bits' | 'linear' | 'memory';
export interface MultiCase {
  vaBits: number;
  pageBytes: number;
  pteBytes: number;
  ask: MultiAsk;
  usedPages: number;
}

export function multiCase(r: Rng, d: Difficulty): MultiCase {
  const asks: MultiAsk[] =
    d === 1
      ? ['levels', 'linear']
      : d === 2
        ? ['levels', 'top-bits', 'linear']
        : ['memory', 'memory', 'top-bits', 'levels'];
  const ask = r.pick(asks);
  for (let attempt = 0; ; attempt++) {
    const c: MultiCase = {
      vaBits: r.pick([32, 36, 39, 40, 42, 44, 48]),
      pageBytes: r.pick([1024, 2048, 4096, 8192, 16384]),
      pteBytes: r.pick([4, 8]),
      ask,
      usedPages: 0,
    };
    const g = ptGeometry(c);
    const needsMulti = ask !== 'linear' && !(ask === 'levels' && d === 1);
    if (needsMulti && g.levels < 2) continue;
    // per il livello esterno preferisce un resto diverso dai bit pieni (più istruttivo)
    if (ask === 'top-bits' && g.bitsPerLevel[0] === g.fullIndexBits && attempt < 30) continue;
    const maxPages = Math.min(2 ** g.vpnBits, 20000);
    c.usedPages = ask === 'memory' ? r.int(Math.min(50, maxPages), maxPages) : 1;
    return c;
  }
}

export const genMultilevel: Generator = (r, d) => {
  const c = multiCase(r, d);
  const g = ptGeometry(c);
  const E = g.entriesPerPage;
  const setup =
    `Indirizzi virtuali a **${c.vaBits} bit**, pagine da **${formatBytes(c.pageBytes)}**, ` +
    `PTE da **${c.pteBytes} B**.`;
  const geo =
    `Offset = log<sub>2</sub>(${c.pageBytes}) = ${g.offsetBits} bit, VPN = ${c.vaBits} − ${g.offsetBits} = ${g.vpnBits} bit; ` +
    `una pagina contiene ${c.pageBytes}/${c.pteBytes} = ${E} PTE, quindi un livello pieno usa ${g.fullIndexBits} bit.`;
  const base = { difficulty: d, sourceRef: SRC } as const;

  if (c.ask === 'levels') {
    const floorL = Math.floor(g.vpnBits / g.fullIndexBits);
    const cands: Cand[] = [
      { v: floorL, note: 'Arrotonda per difetto: restano bit di VPN senza livello.' },
      { v: g.levels + 1, note: "Aggiunge un livello inutile (conta anche l'offset come indice)." },
      {
        v: Math.ceil(c.vaBits / g.fullIndexBits),
        note: "Divide tutti i bit dell'indirizzo, offset compreso, invece del solo VPN.",
      },
      { v: g.levels - 1, note: 'Sottostima di un livello.' },
    ].filter((x) => x.v >= 1);
    const o = numWithNotes(g.levels, cands, r, { decimals: 0 });
    return {
      ...base,
      stem:
        `${setup} Ogni tabella di ogni livello occupa esattamente una pagina.\n\n` +
        `Quanti livelli servono per la page table multilivello?`,
      answer: o.answer,
      distractors: o.distractors,
      notes: o.notes,
      explanation: `${geo} Livelli = ⌈${g.vpnBits}/${g.fullIndexBits}⌉ = ${g.levels}.`,
    };
  }

  if (c.ask === 'top-bits') {
    const top = g.bitsPerLevel[0]!;
    const cands: Cand[] = [
      { v: g.fullIndexBits, note: 'Assume che anche il livello più esterno sia pieno.' },
      { v: g.vpnBits, note: 'Indica tutto il VPN invece del solo indice del livello esterno.' },
      { v: g.offsetBits, note: "Confonde l'indice esterno con l'offset." },
      { v: g.fullIndexBits - top, note: 'Usa il complemento dei bit del livello esterno.' },
      { v: top + 1, note: 'Off-by-one.' },
    ].filter((x) => x.v >= 1);
    const o = numWithNotes(top, cands, r, { decimals: 0, unit: 'bit' });
    return {
      ...base,
      stem:
        `${setup} Ogni tabella occupa una pagina. I livelli interni usano tutti i bit possibili ` +
        `(una tabella piena); il livello più esterno usa i bit rimanenti del VPN.\n\n` +
        `Quanti bit di indice ha il livello più esterno?`,
      answer: o.answer,
      distractors: o.distractors,
      notes: o.notes,
      explanation:
        `${geo} Livelli = ${g.levels}. I ${g.levels - 1} livelli interni usano ${g.fullIndexBits} bit ciascuno ` +
        `(${(g.levels - 1) * g.fullIndexBits}), quindi il livello esterno ne usa ${g.vpnBits} − ${(g.levels - 1) * g.fullIndexBits} = ${top}.`,
    };
  }

  if (c.ask === 'linear') {
    const lin = linearTableBytes(g);
    const cands: TCand[] = [
      {
        v: formatBytes(2 ** g.vpnBits),
        note: 'Conta 1 byte per pagina, dimenticando la dimensione della PTE.',
      },
      {
        v: formatBytes(2 ** c.vaBits * c.pteBytes),
        note: "Usa una PTE per indirizzo anziché per pagina (dimentica l'offset).",
      },
      {
        v: formatBytes(2 ** g.vpnBits * c.pageBytes),
        note: 'Calcola lo spazio virtuale, non la tabella.',
      },
      { v: formatBytes(lin * 2), note: 'Raddoppia la dimensione.' },
    ];
    const o = textWithNotes(
      formatBytes(lin),
      cands,
      [formatBytes(lin / 2), formatBytes(lin * 4)],
      r,
    );
    return {
      ...base,
      stem:
        `${setup}\n\nQual è la dimensione di una page table **lineare** (un'unica tabella con una PTE ` +
        `per ogni pagina virtuale)?`,
      answer: o.answer,
      distractors: o.distractors,
      notes: o.notes,
      explanation: `${geo} Entry = 2<sup>${g.vpnBits}</sup>, dimensione = 2<sup>${g.vpnBits}</sup> · ${c.pteBytes} B = ${formatBytes(lin)}.`,
    };
  }

  // memory
  const u = multiLevelUsage(g, c.usedPages);
  const lin = linearTableBytes(g);
  const bottom = u.tablesPerLevel[u.tablesPerLevel.length - 1]!;
  const cands: TCand[] = [
    { v: formatBytes(lin), note: 'È la dimensione della tabella lineare, non della multilivello.' },
    { v: formatBytes(bottom * c.pageBytes), note: "Conta solo le tabelle dell'ultimo livello." },
    {
      v: formatBytes(u.totalBytes - c.pageBytes),
      note: 'Dimentica la tabella del livello più esterno.',
    },
    {
      v: formatBytes(c.usedPages * c.pteBytes),
      note: 'Conta solo le PTE usate, ma ogni tabella occupa una pagina intera.',
    },
  ];
  const o = textWithNotes(
    formatBytes(u.totalBytes),
    cands,
    [formatBytes(u.totalBytes + c.pageBytes), formatBytes(u.totalBytes * 2)],
    r,
  );
  const perLevel = u.tablesPerLevel.map((t, i) => `livello ${i + 1}: ${t}`).join(', ');
  return {
    ...base,
    stem:
      `${setup} La page table è a ${g.levels} livelli e ogni tabella occupa esattamente una pagina; ` +
      `si allocano solo le tabelle necessarie.\n\n` +
      `Un processo usa **${c.usedPages} pagine virtuali contigue** a partire dalla pagina 0. ` +
      `Quanta memoria occupano in totale le tabelle?`,
    answer: o.answer,
    distractors: o.distractors,
    notes: o.notes,
    explanation:
      `${geo} Con ${E} PTE per tabella, le ${c.usedPages} pagine richiedono ⌈${c.usedPages}/${E}⌉ = ${bottom} tabelle foglia ` +
      `e così via verso l'alto (tabelle per livello, dall'esterno: ${perLevel}). ` +
      `Totale ${u.totalTables} tabelle · ${formatBytes(c.pageBytes)} = ${formatBytes(u.totalBytes)} ` +
      `(contro ${formatBytes(lin)} della tabella lineare).`,
  };
};

// ───────────────────────────── tlb.array ─────────────────────────────

export type ArrayAsk = 'misses' | 'hits' | 'rate';
export interface ArrayCase extends Required<Omit<ArrayAccess, 'tlbEntries'>> {
  tlbEntries?: number;
  /** Elementi totali dell'array (la scansione ne legge `count`). */
  total: number;
  ask: ArrayAsk;
}

export function arrayCase(r: Rng, d: Difficulty): ArrayCase {
  const pageBytes = r.pick([512, 1024, 2048, 4096]);
  const elemBytes = r.pick([4, 8, 16].filter((e) => e <= pageBytes / 16));
  const perPage = pageBytes / elemBytes;
  const pageNo = r.int(2, 60);
  const off = d === 1 ? 0 : r.int(0, perPage - 1) * elemBytes;
  const base = pageNo * pageBytes + off;
  let total: number;
  let stride = 1;
  let passes = 1;
  let tlbEntries: number | undefined;
  let ask: ArrayAsk;
  if (d === 1) {
    total = perPage * r.int(3, 10);
    ask = 'misses';
  } else if (d === 2) {
    total = r.int(perPage, perPage * 14) + r.int(0, perPage - 1);
    ask = r.pick<ArrayAsk>(['misses', 'hits', 'rate']);
  } else {
    total = r.int(perPage * 3, perPage * 12);
    stride = r.pick([1, 1, 2, 4, perPage / 2, perPage, perPage * 2]);
    passes = r.pick([1, 2, 2]);
    tlbEntries = r.pick([2, 3, 4, 6]);
    ask = r.pick<ArrayAsk>(['misses', 'misses', 'rate']);
  }
  const count = Math.ceil(total / stride);
  return { base, elemBytes, count, stride, pageBytes, passes, tlbEntries, total, ask };
}

export const genArray: Generator = (r, d) => {
  const c = arrayCase(r, d);
  const A = c.count * c.passes;
  const sim = simulateArray(c);
  const val = (m: number) =>
    c.ask === 'misses' ? m : c.ask === 'hits' ? A - m : (100 * (A - m)) / A;
  const answer = val(sim.misses);
  const perPage = c.pageBytes / c.elemBytes;
  const totalBytes = c.total * c.elemBytes;
  const alt = (o: Partial<ArrayAccess>) => simulateArray({ ...c, ...o });

  const cands: Cand[] = [];
  const addM = (m: number, note: string) => {
    if (m >= 0 && m <= A) cands.push({ v: val(m), note });
  };
  if (c.stride === 1 && c.passes === 1 && c.tlbEntries === undefined) {
    addM(
      Math.floor(totalBytes / c.pageBytes),
      "Arrotonda per difetto le pagine occupate (ignora l'allineamento).",
    );
    addM(Math.ceil(totalBytes / c.pageBytes), "Assume l'array allineato all'inizio di una pagina.");
    addM(sim.misses + 1, 'Off-by-one sul numero di pagine.');
    addM(sim.misses - 1, 'Off-by-one sul numero di pagine.');
    addM(
      A,
      'Conta un miss per ogni accesso, ignorando che gli elementi di una pagina condividono la entry.',
    );
  } else {
    addM(
      alt({ stride: 1, count: c.total, passes: 1, tlbEntries: undefined }).misses,
      "Ignora il passo: conta le pagine dell'intero array.",
    );
    addM(sim.missesPerPass[0]!, 'Conta solo i miss della prima scansione.');
    addM(
      alt({ tlbEntries: undefined }).misses,
      'Ignora la capacità limitata: un miss per pagina una sola volta.',
    );
    addM(
      sim.distinctPages * c.passes,
      'Assume che ogni scansione rifaccia un miss per ogni pagina.',
    );
    addM(A, 'Conta un miss per ogni accesso.');
    addM(sim.misses + 1, 'Off-by-one.');
  }
  // scambio hit/miss
  if (c.ask === 'misses')
    cands.push({ v: A - sim.misses, note: 'Restituisce gli hit invece dei miss.' });
  else if (c.ask === 'hits')
    cands.push({ v: sim.misses, note: 'Restituisce i miss invece degli hit.' });
  else cands.push({ v: 100 - answer, note: "Restituisce il miss rate invece dell'hit rate." });

  const o = numWithNotes(
    answer,
    cands,
    r,
    c.ask === 'rate' ? { unit: '%', decimals: 2 } : { decimals: 0 },
  );

  const hex = `0x${c.base.toString(16).toUpperCase()}`;
  const scan =
    c.stride === 1
      ? `legge in ordine i primi **${c.count}** elementi`
      : `legge un elemento ogni **${c.stride}** (indici 0, ${c.stride}, ${2 * c.stride}, …): **${c.count}** letture`;
  const rep =
    c.passes === 1 ? '' : ` La scansione viene ripetuta **${c.passes} volte** di seguito.`;
  const tlbText =
    c.tlbEntries === undefined
      ? 'La TLB è inizialmente vuota e abbastanza capiente da non espellere mai entry.'
      : `La TLB è inizialmente vuota, ha **${c.tlbEntries} entry** e usa sostituzione LRU.`;
  const question =
    c.ask === 'misses'
      ? 'Quanti TLB miss si verificano?'
      : c.ask === 'hits'
        ? 'Quanti TLB hit si verificano?'
        : "Qual è l'hit rate della TLB?";
  const stem =
    `Un array di **${c.total} elementi** da **${c.elemBytes} B** parte dall'indirizzo virtuale ${hex}; ` +
    `le pagine sono da **${formatBytes(c.pageBytes)}** (gli elementi non attraversano mai due pagine). ` +
    `Un programma ${scan}.${rep}\n\n` +
    `${tlbText} Si considerano solo gli accessi ai dati dell'array; ogni lettura è un accesso e ` +
    `la prima lettura di una pagina non presente in TLB è un miss.\n\n${question}`;

  const firstPage = Math.floor(c.base / c.pageBytes);
  const lastPage = Math.floor((c.base + (c.count - 1) * c.stride * c.elemBytes) / c.pageBytes);
  const steps =
    `${perPage} elementi per pagina; prima lettura in pagina ${firstPage}, ultima in pagina ${lastPage}` +
    (c.stride === 1
      ? ` → ${sim.distinctPages} pagine distinte.`
      : ` → ${sim.distinctPages} pagine distinte toccate.`);
  const simText =
    c.passes === 1 && c.tlbEntries === undefined
      ? `Con TLB capiente c'è un miss per pagina: ${sim.misses} miss e ${sim.hits} hit su ${A} accessi.`
      : `Simulando la TLB: miss per scansione = ${sim.missesPerPass.join(', ')}; totale ${sim.misses} miss e ${sim.hits} hit su ${A} accessi` +
        (c.tlbEntries !== undefined && sim.distinctPages > c.tlbEntries && c.passes > 1
          ? ` (le pagine toccate superano le ${c.tlbEntries} entry: con LRU le più vecchie sono già state espulse quando si ripassa).`
          : '.');
  const fin = c.ask === 'rate' ? ` Hit rate = ${sim.hits}/${A} = ${fmt(answer, 2)}%.` : '';
  return {
    difficulty: d,
    stem,
    answer: o.answer,
    distractors: o.distractors,
    notes: o.notes,
    explanation: `${steps} ${simText}${fin}`,
    sourceRef: SRC,
  };
};

export const GENERATORS: Record<string, Generator> = {
  'tlb.emat': genEmat,
  'tlb.multilivello': genMultilevel,
  'tlb.array': genArray,
};
