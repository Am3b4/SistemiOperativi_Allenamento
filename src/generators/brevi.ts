// Calcoli da una riga, nello stile delle domande numeriche della prova: tempo di CPU, bit di
// indirizzo, copertura della TLB, limiti di un file system e semafori contatori.
// Modulo puro (niente Preact, storage, rete). I dati dello stem si estraggono prima delle opzioni.

import type { Difficulty, Distractors, Generator, Notes, QuestionData } from '../engine/question';
import type { Rng } from '../engine/rng';
import { fmt, numericOptions, pickDistractors } from './util';

interface NumCand {
  v: number;
  note: string;
}
interface TxtCand {
  t: string;
  note: string;
}
type Options = Pick<QuestionData, 'answer' | 'distractors' | 'notes'>;

const NEAR = 'Valore vicino ma non ottenuto applicando la formula.';

function num(
  answer: number,
  cands: NumCand[],
  r: Rng,
  opts: { decimals?: number; unit?: string; step?: number } = {},
): Options {
  const o = numericOptions(
    answer,
    cands.map((c) => c.v),
    r,
    opts,
  );
  const notes = o.values.map((v) => cands.find((c) => Math.abs(c.v - v) < 1e-9)?.note ?? NEAR);
  return { answer: o.answer, distractors: o.distractors, notes: notes as Notes };
}

function txt(answer: string, cands: TxtCand[], fallbacks: string[], r: Rng): Options {
  const distractors: Distractors = pickDistractors(
    answer,
    cands.map((c) => c.t),
    fallbacks,
    r,
  );
  const notes = distractors.map((d) => cands.find((c) => c.t === d)?.note ?? NEAR);
  return { answer, distractors, notes: notes as Notes };
}

const KiB = 1024;
const UNITS = ['byte', 'KiB', 'MiB', 'GiB', 'TiB', 'PiB', 'EiB', 'ZiB'];

/** 2^bits byte nell'unità binaria più grande che dà un valore intero: 36 → '64 GiB'. */
export function pow2Bytes(bits: number): string {
  if (!Number.isInteger(bits) || bits < 0) throw new Error(`Esponente non valido: ${bits}`);
  const u = Math.min(Math.floor(bits / 10), UNITS.length - 1);
  return `${2 ** (bits - 10 * u)} ${UNITS[u]}`;
}

const pow2Candidates = (list: [number, string][]): TxtCand[] =>
  list.filter(([b]) => b >= 0).map(([b, note]) => ({ t: pow2Bytes(b), note }));
const pow2Near = (bits: number): string[] =>
  [-3, -2, -1, 1, 2, 3].filter((k) => bits + k >= 0).map((k) => pow2Bytes(bits + k));

const log2 = (x: number): number => Math.round(Math.log2(x));

// ───────────────────────────── arch.cpu ─────────────────────────────

/** Tempo di CPU in ms: N milioni di istruzioni, CPI medio, clock in GHz. */
export const cpuTimeMs = (mInstr: number, cpi: number, ghz: number): number => (mInstr * cpi) / ghz;

const genCpu: Generator = (r, d) => {
  const base = { difficulty: d, sourceRef: 'Lez. 1.1' } as const;
  const ghz = r.pick([1, 1.5, 2, 2.5, 3, 4]);
  const cpi = r.pick([1.2, 1.5, 2, 2.5, 3, 4]);
  if (d === 1) {
    // multipli di 120 ms: il numero di istruzioni viene sempre intero
    const mInstr = Math.round((120 * r.int(1, 8) * ghz) / cpi);
    const t = cpuTimeMs(mInstr, cpi, ghz);
    return {
      ...base,
      stem: `Un programma esegue ${mInstr} milioni di istruzioni con un CPI medio di ${cpi} su una CPU a ${ghz} GHz. Quanto tempo di CPU impiega?`,
      ...num(
        t,
        [
          { v: mInstr / ghz, note: 'Ignora il CPI: conta un ciclo per istruzione.' },
          { v: mInstr / (cpi * ghz), note: 'Divide per il CPI invece di moltiplicare.' },
          { v: mInstr * cpi, note: 'Conta i cicli ma non divide per la frequenza.' },
          { v: mInstr * cpi * ghz, note: 'Moltiplica per la frequenza invece di dividere.' },
          { v: t * 10, note: 'Errore di un fattore 10 nella conversione delle unità.' },
        ],
        r,
        { decimals: 0, unit: 'ms' },
      ),
      explanation: `Cicli = istruzioni × CPI = ${mInstr} · 10⁶ × ${cpi} = ${fmt(mInstr * cpi, 0)} · 10⁶. Tempo = cicli / frequenza = ${fmt(mInstr * cpi, 0)} · 10⁶ / (${ghz} · 10⁹) s = ${fmt(t, 0)} ms.`,
    };
  }
  if (d === 2) {
    // CPI medio pesato di una miscela di istruzioni
    const [cA, cM, cB] = [1, r.pick([4, 5, 6, 8]), r.pick([2, 3])];
    const pM = r.pick([20, 30, 40]);
    const pB = r.pick([10, 20]);
    const pA = 100 - pM - pB;
    const avg = (pA * cA + pM * cM + pB * cB) / 100;
    return {
      ...base,
      stem: `In un programma il ${pA}% delle istruzioni è aritmetico (CPI ${cA}), il ${pM}% accede alla memoria (CPI ${cM}) e il ${pB}% sono salti (CPI ${cB}). Qual è il CPI medio?`,
      ...num(
        avg,
        [
          { v: (cA + cM + cB) / 3, note: 'Media semplice: non pesa i CPI con le frequenze.' },
          {
            v: (pA * cA + pM * cM) / 100,
            note: 'Dimentica il contributo dei salti.',
          },
          {
            v: (pA * cA + pB * cM + pM * cB) / 100,
            note: 'Scambia le percentuali di memoria e salti.',
          },
          { v: cM, note: 'È il CPI delle istruzioni più lente, non la media.' },
          { v: 100 / (pA / cA + pM / cM + pB / cB), note: 'Media armonica: qui si mediano cicli.' },
        ],
        r,
        { decimals: 2 },
      ),
      explanation: `CPI medio = ${pA / 100}·${cA} + ${pM / 100}·${cM} + ${pB / 100}·${cB} = ${fmt(avg)}.`,
    };
  }
  // d = 3: confronto tra due CPU con la stessa ISA
  const ghz2 = r.pick([1, 1.5, 2, 2.5, 3, 4].filter((x) => x !== ghz));
  const cpi2 = r.pick(
    [1, 1.2, 1.5, 2, 2.5, 3].filter((x) => x !== cpi && Math.abs(x / ghz2 - cpi / ghz) > 0.05),
  );
  const tA = cpi / ghz;
  const tB = cpi2 / ghz2;
  const [fast, slow] = tA < tB ? ['A', 'B'] : ['B', 'A'];
  const ratio = Math.max(tA, tB) / Math.min(tA, tB);
  const say = (w: string, x: number) => `${w}, di ${fmt(x)} volte`;
  const byClock = Math.max(ghz, ghz2) / Math.min(ghz, ghz2);
  const byCpi = Math.max(cpi, cpi2) / Math.min(cpi, cpi2);
  const [cs, cf] = tA < tB ? [cpi2 * ghz2, cpi * ghz] : [cpi * ghz, cpi2 * ghz2];
  return {
    ...base,
    stem: `Due CPU eseguono lo stesso programma compilato per la stessa ISA. La A ha clock ${ghz} GHz e CPI ${cpi}; la B ha clock ${ghz2} GHz e CPI ${cpi2}. Quale è più veloce, e di quanto?`,
    ...txt(
      say(fast, ratio),
      [
        {
          t: say(ghz > ghz2 ? 'A' : 'B', byClock),
          note: 'Confronta solo le frequenze: conta anche il CPI.',
        },
        {
          t: say(cpi < cpi2 ? 'A' : 'B', byCpi),
          note: 'Confronta solo i CPI: conta anche la frequenza.',
        },
        { t: say(slow, ratio), note: 'Il rapporto è giusto, ma il tempo minore è dell’altra CPU.' },
        {
          t: say(cf < cs ? fast : slow, Math.max(cs, cf) / Math.min(cs, cf)),
          note: 'Moltiplica CPI e frequenza: il tempo è CPI / frequenza.',
        },
      ],
      [say(fast, ratio + 0.5), say(slow, ratio + 0.5), say(fast, ratio + 1), say(slow, ratio + 1)],
      r,
    ),
    explanation: `A parità di istruzioni il tempo è proporzionale a CPI / frequenza: A = ${cpi}/${ghz} = ${fmt(tA)} ns per istruzione, B = ${cpi2}/${ghz2} = ${fmt(tB)} ns. Vince ${fast}, di ${fmt(ratio)} volte.`,
  };
};

// ───────────────────────────── arch.indirizzi ─────────────────────────────

const genIndirizzi: Generator = (r, d) => {
  const base = { difficulty: d, sourceRef: 'Lez. 1.1' } as const;
  const bits = r.pick([16, 18, 20, 22, 26, 28, 30, 34, 36, 38, 40]);
  if (d === 1) {
    if (r.chance(0.6)) {
      return {
        ...base,
        stem: `Il bus indirizzi di un calcolatore ha ${bits} linee e la memoria è indirizzata al byte. Quanta memoria si può indirizzare al massimo?`,
        ...txt(
          pow2Bytes(bits),
          pow2Candidates([
            [bits - 3, 'Divide per 8: gli indirizzi individuano byte, non bit.'],
            [bits - 1, 'Usa un bit in meno: con n linee gli indirizzi sono 2ⁿ.'],
            [bits + 3, 'Moltiplica per 8: ogni indirizzo vale un byte, non otto.'],
            [bits + 1, 'Usa un bit in più: con n linee gli indirizzi sono 2ⁿ.'],
          ]),
          pow2Near(bits),
          r,
        ),
        explanation: `${bits} linee danno 2^${bits} indirizzi distinti, uno per byte: 2^${bits} byte = ${pow2Bytes(bits)}.`,
      };
    }
    return {
      ...base,
      stem: `Una memoria fisica da ${pow2Bytes(bits)} è indirizzata al byte. Quanti bit servono per l’indirizzo fisico?`,
      ...num(
        bits,
        [
          { v: bits + 3, note: 'Conta i bit di memoria invece dei byte.' },
          { v: bits - 3, note: 'Divide per 8 senza motivo: ogni byte ha già un indirizzo.' },
          { v: bits - 1, note: 'Con un bit in meno si raggiunge solo metà della memoria.' },
          { v: bits - 10, note: 'Perde un fattore 2^10 nella conversione dell’unità.' },
        ],
        r,
        { decimals: 0, unit: 'bit', step: 1 },
      ),
      explanation: `${pow2Bytes(bits)} = 2^${bits} byte, quindi servono ${bits} bit.`,
    };
  }
  if (d === 2) {
    const w = r.pick([2, 4, 8]);
    const n = r.pick([16, 20, 24, 28, 30]);
    const lw = log2(w);
    return {
      ...base,
      stem: `Un processore ha indirizzi di ${n} bit e ogni indirizzo individua una parola di ${w} byte. Quanta memoria può indirizzare in tutto?`,
      ...txt(
        pow2Bytes(n + lw),
        pow2Candidates([
          [n, 'Conta un byte per indirizzo: qui ogni indirizzo vale una parola.'],
          [n - lw, 'Divide per la dimensione della parola invece di moltiplicare.'],
          [n + lw + 3, 'Moltiplica anche per 8: la parola è già espressa in byte.'],
          [n + 3, 'Moltiplica per 8 bit invece che per i byte della parola.'],
        ]),
        pow2Near(n + lw),
        r,
      ),
      explanation: `2^${n} indirizzi × ${w} byte = 2^${n} × 2^${lw} = 2^${n + lw} byte = ${pow2Bytes(n + lw)}.`,
    };
  }
  const k = r.int(2, 4);
  const from = r.pick([20, 24, 32, 36]);
  return {
    ...base,
    stem: `Un calcolatore indirizzato al byte ha un bus indirizzi da ${from} linee; un nuovo modello ne aggiunge ${k}. Come cambia la memoria massima indirizzabile?`,
    ...txt(
      `Da ${pow2Bytes(from)} a ${pow2Bytes(from + k)}`,
      [
        {
          t: `Da ${pow2Bytes(from)} a ${2 ** (from % 10) * k} ${UNITS[Math.floor(from / 10)]}`,
          note: 'Moltiplica per il numero di linee: ogni linea in più raddoppia la memoria.',
        },
        {
          t: `Da ${pow2Bytes(from)} a ${pow2Bytes(from + 1)}`,
          note: 'Raddoppia una volta sola, qualunque sia il numero di linee aggiunte.',
        },
        {
          t: `Da ${pow2Bytes(from - 3)} a ${pow2Bytes(from + k - 3)}`,
          note: 'Divide per 8: gli indirizzi individuano byte, non bit.',
        },
        {
          t: `Resta ${pow2Bytes(from)}: conta solo l’ampiezza del bus dati`,
          note: 'Il bus dati decide quanti byte passano per volta, non quanti se ne indirizzano.',
        },
      ],
      [`Da ${pow2Bytes(from)} a ${pow2Bytes(from + k + 1)}`],
      r,
    ),
    explanation: `Ogni linea raddoppia gli indirizzi: 2^${from} byte = ${pow2Bytes(from)}, 2^${from + k} byte = ${pow2Bytes(from + k)}, cioè ${2 ** k} volte tanto.`,
  };
};

// ───────────────────────────── tlb.copertura ─────────────────────────────

const genCopertura: Generator = (r, d) => {
  const base = { difficulty: d, sourceRef: 'Lez. 2.6' } as const;
  const e = r.pick([5, 6, 7, 8, 9, 10, 11]); // 2^e voci
  const p = r.pick([12, 13, 14, 16]); // pagine da 4, 8, 16, 64 KiB
  if (d === 1) {
    return {
      ...base,
      stem: `Una TLB ha ${2 ** e} voci e le pagine sono da ${pow2Bytes(p)}. Quanta memoria copre al massimo (TLB reach)?`,
      ...txt(
        pow2Bytes(e + p),
        pow2Candidates([
          [p, 'È la memoria coperta da una sola voce.'],
          [e + p - 3, 'Divide per 8: la pagina è già in byte.'],
          [e + p - 1, 'Conta metà delle voci.'],
          [e + p + 1, 'Conta il doppio delle voci.'],
        ]),
        pow2Near(e + p),
        r,
      ),
      explanation: `Copertura = voci × dimensione della pagina = ${2 ** e} × ${pow2Bytes(p)} = ${pow2Bytes(e + p)}.`,
    };
  }
  if (d === 2) {
    const ws = p + r.int(4, 9);
    const n = 2 ** (ws - p);
    return {
      ...base,
      stem: `Un programma lavora su ${pow2Bytes(ws)} di memoria, con pagine da ${pow2Bytes(p)}. Quante voci deve avere la TLB per coprire tutto il working set?`,
      ...num(
        n,
        [
          { v: n / 2, note: 'Con metà delle voci si copre solo metà del working set.' },
          { v: n * 2, note: 'Sono il doppio di quelle necessarie.' },
          { v: n * 8, note: 'Usa i bit al posto dei byte.' },
          { v: 2 ** (ws - 10), note: 'Conta i KiB, cioè una voce ogni 1024 byte.' },
          { v: ws - p, note: 'È il numero di bit, non di pagine.' },
        ],
        r,
        { decimals: 0 },
      ),
      explanation: `Serve una voce per pagina: ${pow2Bytes(ws)} / ${pow2Bytes(p)} = 2^${ws - p} = ${n}.`,
    };
  }
  // d = 3: TLB con pagine normali e grandi
  const small = r.pick([64, 128, 256]);
  const huge = r.pick([4, 8, 16, 32]);
  const mib = (small * 4) / KiB + huge * 2;
  return {
    ...base,
    stem: `Una TLB ha ${small} voci per pagine da 4 KiB e ${huge} voci per huge page da 2 MiB. Quanta memoria copre in tutto?`,
    ...num(
      mib,
      [
        { v: huge * 2, note: 'Dimentica le voci per le pagine da 4 KiB.' },
        { v: (small * 4) / KiB, note: 'Dimentica le voci per le huge page.' },
        { v: (small + huge) * 2, note: 'Tratta tutte le voci come huge page.' },
        { v: ((small + huge) * 4) / KiB, note: 'Tratta tutte le voci come pagine da 4 KiB.' },
      ],
      r,
      { decimals: 2, unit: 'MiB' },
    ),
    explanation: `${small} × 4 KiB = ${small * 4} KiB = ${fmt((small * 4) / KiB)} MiB; ${huge} × 2 MiB = ${huge * 2} MiB. Totale ${fmt(mib)} MiB.`,
  };
};

// ───────────────────────────── fsi.limiti ─────────────────────────────

const genLimiti: Generator = (r, d) => {
  const base = { difficulty: d, sourceRef: 'Lez. 4.5' } as const;
  const b = r.pick([9, 10, 11, 12, 13]); // blocco da 512 B a 8 KiB
  if (d === 1) {
    const n = r.pick([16, 20, 24, 28, 32, 36, 40]);
    return {
      ...base,
      stem: `Un file system numera i blocchi con ${n} bit e usa blocchi da ${pow2Bytes(b)}. Qual è la dimensione massima del volume?`,
      ...txt(
        pow2Bytes(n + b),
        pow2Candidates([
          [n, 'Conta i blocchi come se fossero byte.'],
          [n + b - 3, 'Divide per 8: il blocco è già in byte.'],
          [n + b - 1, 'Usa un bit in meno: i numeri di blocco sono 2ⁿ.'],
          [n + b + 3, 'Moltiplica per 8 bit senza motivo.'],
        ]),
        pow2Near(n + b),
        r,
      ),
      explanation: `2^${n} blocchi × 2^${b} byte = 2^${n + b} byte = ${pow2Bytes(n + b)}.`,
    };
  }
  if (d === 2) {
    if (r.chance(0.5)) {
      const size = b + r.pick([18, 20, 22, 24, 28, 30]);
      return {
        ...base,
        stem: `Si vuole un volume da ${pow2Bytes(size)} con blocchi da ${pow2Bytes(b)}. Quanti bit servono, almeno, per il numero di blocco?`,
        ...num(
          size - b,
          [
            { v: size, note: 'Sono i bit per indirizzare i byte, non i blocchi.' },
            { v: b, note: 'Sono i bit dell’offset dentro il blocco.' },
            { v: size - b - 1, note: 'Con un bit in meno si copre solo metà del volume.' },
            { v: size - b + 3, note: 'Conta i bit di memoria al posto dei byte.' },
          ],
          r,
          { decimals: 0, unit: 'bit', step: 1 },
        ),
        explanation: `Blocchi = 2^${size} / 2^${b} = 2^${size - b}: servono ${size - b} bit.`,
      };
    }
    const g = 2 * b + 3;
    return {
      ...base,
      stem: `Un gruppo di blocchi ha una sola data bitmap, grande un blocco da ${pow2Bytes(b)}, con un bit per blocco. Quanti dati può contenere al massimo il gruppo?`,
      ...txt(
        pow2Bytes(g),
        pow2Candidates([
          [2 * b, 'Usa un byte per blocco: la bitmap ha un bit per blocco.'],
          [b + 3, 'È il numero di blocchi coperti, non la loro dimensione in byte.'],
          [b, 'È la dimensione della bitmap.'],
          [g + 1, 'Conta il doppio dei bit disponibili.'],
        ]),
        pow2Near(g),
        r,
      ),
      explanation: `La bitmap ha 8 × ${2 ** b} = ${2 ** (b + 3)} bit, quindi copre ${2 ** (b + 3)} blocchi da ${pow2Bytes(b)}: ${pow2Bytes(g)}.`,
    };
  }
  const len = r.pick([12, 14, 15, 16]);
  const k = r.pick([2, 4, 8]);
  const total = len + b + log2(k);
  return {
    ...base,
    stem: `Un inode contiene ${k} extent; ogni extent copre al massimo 2^${len} blocchi contigui da ${pow2Bytes(b)}. Quanto può essere grande un file descritto dai soli extent nell’inode?`,
    ...txt(
      pow2Bytes(total),
      pow2Candidates([
        [len + b, 'È la dimensione coperta da un solo extent.'],
        [b + log2(k), 'Tratta ogni extent come il puntatore a un solo blocco.'],
        [len + log2(k), 'Conta i blocchi ma non li moltiplica per la loro dimensione.'],
        [total + 3, 'Moltiplica per 8 bit senza motivo.'],
      ]),
      pow2Near(total),
      r,
    ),
    explanation: `Un extent copre 2^${len} × ${pow2Bytes(b)} = ${pow2Bytes(len + b)}; ${k} extent coprono ${pow2Bytes(total)}.`,
  };
};

// ───────────────────────────── sem.valore ─────────────────────────────

/** Stato dopo `waits` sem_wait e poi `posts` sem_post di altri thread (semantica POSIX). */
export function semCount(init: number, waits: number, posts: number) {
  const passedNow = Math.min(init, waits);
  const blocked0 = waits - passedNow;
  const woken = Math.min(blocked0, posts);
  return {
    passed: passedNow + woken,
    blocked: blocked0 - woken,
    value: init - passedNow + (posts - woken),
  };
}

/** Intero con segno meno tipografico. */
const int = (n: number) => (n < 0 ? `−${-n}` : `${n}`);
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

const genSemValore: Generator = (r: Rng, d: Difficulty) => {
  const base = { difficulty: d, sourceRef: 'Lez. 3.4' } as const;
  const init = r.int(1, 5);
  const waits = init + r.int(1, 4);
  const say = (passed: number, blocked: number, value: number) =>
    `${plural(passed, 'passa', 'passano')}, ${plural(blocked, 'si blocca', 'si bloccano')}, valore ${int(value)}`;
  if (d === 1) {
    const s = semCount(init, waits, 0);
    return {
      ...base,
      stem: `Un semaforo POSIX vale ${init}. ${waits} thread chiamano \`sem_wait\` e nessuno chiama \`sem_post\`. Che cosa succede?`,
      ...txt(
        say(s.passed, s.blocked, 0),
        [
          {
            t: say(s.passed, s.blocked, -s.blocked),
            note: 'Il valore negativo è del modello di Dijkstra: in POSIX non scende sotto 0.',
          },
          {
            t: say(init - 1, s.blocked + 1, 0),
            note: 'Anche l’ultimo posto è utilizzabile: si passa finché il valore è maggiore di 0.',
          },
          {
            t: say(waits, 0, 0),
            note: 'Con valore 0 la wait blocca: non passano tutti.',
          },
          {
            t: say(s.blocked, s.passed, 0),
            note: 'Scambia i thread che passano con quelli che si bloccano.',
          },
          {
            t: say(1, waits - 1, init - 1),
            note: 'Sarebbe il comportamento di un lock: qui i posti sono più di uno.',
          },
        ],
        [say(s.passed, s.blocked, 1), say(s.passed, s.blocked, init), say(init + 1, waits - 1, 0)],
        r,
      ),
      explanation: `Passa un thread per ogni unità del valore iniziale: ${init}. Il valore arriva a 0 e gli altri ${waits} − ${init} = ${s.blocked} si bloccano; in POSIX il valore resta 0.`,
    };
  }
  const posts = r.int(1, 5);
  const s = semCount(init, waits, posts);
  if (d === 2) {
    return {
      ...base,
      stem: `Un semaforo POSIX vale ${init}. ${waits} thread chiamano \`sem_wait\`; poi altri thread chiamano \`sem_post\` ${plural(posts, 'volta', 'volte')}. Quanti restano bloccati e quanto vale il semaforo?`,
      ...txt(
        `Bloccati ${s.blocked}, valore ${s.value}`,
        [
          {
            t: `Bloccati ${s.blocked}, valore ${posts}`,
            note: 'Una post che sveglia un thread non aumenta il valore.',
          },
          {
            t: `Bloccati ${waits - init}, valore ${posts}`,
            note: 'Le post svegliano i thread bloccati, uno per volta.',
          },
          {
            t: `Bloccati ${s.blocked}, valore ${int(init - waits)}`,
            note: 'In POSIX il valore non è mai negativo.',
          },
          { t: 'Bloccati 0, valore 0', note: 'Ogni post sveglia un solo thread.' },
          {
            t: `Bloccati ${s.blocked + 1}, valore ${s.value}`,
            note: 'Un thread in meno di quelli svegliati davvero.',
          },
        ],
        [`Bloccati ${s.blocked}, valore ${s.value + 1}`, `Bloccati ${s.blocked + 1}, valore 0`],
        r,
      ),
      explanation: `Prima si bloccano ${waits} − ${init} = ${waits - init} thread. Le ${posts} post ne svegliano ${Math.min(waits - init, posts)}; ${s.value > 0 ? `quelle in più portano il valore a ${s.value}` : 'nessuna post avanza, quindi il valore resta 0'}. Bloccati: ${s.blocked}.`,
    };
  }
  // d = 3: modello di Dijkstra, dichiarato nello stem
  const v = init - waits + posts;
  return {
    ...base,
    stem: `Nel modello originale di Dijkstra, in cui il valore può diventare negativo, un semaforo parte da ${init}. Si eseguono ${waits} \`wait\` e poi ${plural(posts, '`post`', '`post`')}. Valore finale e thread bloccati?`,
    ...txt(
      `Valore ${int(v)}, bloccati ${Math.max(0, -v)}`,
      [
        {
          t: `Valore ${s.value}, bloccati ${s.blocked}`,
          note: 'È il valore con la semantica POSIX, che non scende sotto 0.',
        },
        {
          t: `Valore ${int(init - waits)}, bloccati ${waits - init}`,
          note: 'Dimentica le post.',
        },
        {
          t: `Valore ${int(v)}, bloccati ${waits - init}`,
          note: 'Ogni post sveglia un thread: i bloccati diminuiscono.',
        },
        {
          t: `Valore ${Math.abs(v)}, bloccati ${v < 0 ? 0 : v}`,
          note: 'Se il valore è −k ci sono k thread bloccati; se è positivo non ce n’è nessuno.',
        },
      ],
      [
        `Valore ${int(v + 1)}, bloccati ${Math.max(0, -v - 1)}`,
        `Valore ${int(v - 1)}, bloccati ${Math.max(0, 1 - v)}`,
        `Valore ${int(v)}, bloccati ${Math.max(0, -v) + 1}`,
        `Valore ${int(v + 2)}, bloccati ${Math.max(0, -v - 2)}`,
        `Valore ${int(v - 2)}, bloccati ${Math.max(0, 2 - v)}`,
      ],
      r,
    ),
    explanation: `Nel modello di Dijkstra ogni wait toglie 1 e ogni post aggiunge 1: ${init} − ${waits} + ${posts} = ${int(v)}. ${v < 0 ? `Un valore −k indica k thread bloccati: ${-v}.` : 'Il valore non è negativo: nessun thread è bloccato.'}`,
  };
};

export const GENERATORS: Record<string, Generator> = {
  'arch.cpu': genCpu,
  'arch.indirizzi': genIndirizzi,
  'tlb.copertura': genCopertura,
  'fsi.limiti': genLimiti,
  'sem.valore': genSemValore,
};
