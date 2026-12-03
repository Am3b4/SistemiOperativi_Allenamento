// Rimpiazzo delle pagine (Lez. 2.7): FIFO, LRU, OPT, Clock (second chance) e tempo di accesso (EAT).
// Modulo puro, deterministico.
//
// Convenzioni (da dichiarare negli stem):
// - pure demand paging, frame inizialmente vuoti; i fault di riempimento contano;
// - i frame vuoti si riempiono in ordine (frame 0, 1, ...); la vittima è rimpiazzata sul suo frame;
// - FIFO: sfratta la pagina caricata da più tempo (un hit non cambia l'ordine);
// - LRU: sfratta la pagina il cui ultimo riferimento è più lontano nel passato;
// - OPT: sfratta la pagina il cui prossimo riferimento è più lontano; a parità (pagine mai più
//   riferite) sfratta quella caricata da più tempo;
// - Clock: use bit = 1 al caricamento e a ogni riferimento; la lancetta parte dal frame 0, scorre
//   azzerando i bit a 1 e si ferma sul primo frame con bit 0 (vittima); dopo il rimpiazzo avanza
//   di una posizione. Durante il riempimento la lancetta resta ferma sul frame 0.

export type ReplPolicy = 'fifo' | 'lru' | 'opt' | 'clock';
export const REPL_POLICIES: ReplPolicy[] = ['fifo', 'lru', 'opt', 'clock'];

export interface ReplStep {
  /** Indice del riferimento (da 0). */
  index: number;
  page: number;
  hit: boolean;
  /** Pagina sfrattata (null se hit o se il frame era vuoto). */
  victim: number | null;
  /** Frame (posizionale) dopo il passo; null = vuoto. */
  frames: (number | null)[];
  /** Solo Clock: use bit di ogni frame dopo il passo. */
  useBits?: number[];
  /** Solo Clock: posizione della lancetta dopo il passo. */
  hand?: number;
}

export interface ReplResult {
  policy: ReplPolicy;
  frames: number;
  steps: ReplStep[];
  faults: number;
  hits: number;
  /** hits / riferimenti, in [0, 1]. */
  hitRate: number;
  /** Pagine residenti alla fine, ordinate in modo crescente. */
  finalSet: number[];
  /** Frame finali in ordine posizionale (null = vuoto). */
  finalFrames: (number | null)[];
}

/** Pagine distinte nella stringa. */
export function distinctPages(refs: readonly number[]): number {
  return new Set(refs).size;
}

/** Fault di riempimento: ogni pagina distinta richiede un fault finché restano frame liberi. */
export function fillFaults(refs: readonly number[], k: number): number {
  return Math.min(k, distinctPages(refs));
}

export function simulate(refs: readonly number[], k: number, policy: ReplPolicy): ReplResult {
  if (!Number.isInteger(k) || k < 1)
    throw new Error('Il numero di frame deve essere un intero ≥ 1');
  if (refs.some((p) => !Number.isInteger(p) || p < 0))
    throw new Error('I riferimenti devono essere interi non negativi');

  const slots: (number | null)[] = Array<number | null>(k).fill(null);
  const loadedAt = Array<number>(k).fill(-1);
  const lastUse = Array<number>(k).fill(-1);
  const use = Array<number>(k).fill(0);
  let hand = 0;
  const steps: ReplStep[] = [];
  let faults = 0;

  const nextUse = (page: number, from: number): number => {
    for (let j = from; j < refs.length; j++) if (refs[j] === page) return j;
    return Infinity;
  };

  refs.forEach((page, i) => {
    const at = slots.indexOf(page);
    let victim: number | null = null;
    const hit = at >= 0;
    if (hit) {
      lastUse[at] = i;
      use[at] = 1;
    } else {
      faults++;
      let slot = slots.indexOf(null);
      if (slot < 0) {
        slot = chooseVictim();
        victim = slots[slot]!;
      }
      slots[slot] = page;
      loadedAt[slot] = i;
      lastUse[slot] = i;
      use[slot] = 1;
      if (policy === 'clock' && victim !== null) hand = (slot + 1) % k;
    }
    const step: ReplStep = { index: i, page, hit, victim, frames: [...slots] };
    if (policy === 'clock') {
      step.useBits = [...use];
      step.hand = hand;
    }
    steps.push(step);

    function chooseVictim(): number {
      const idx = [...Array(k).keys()];
      const byMin = (key: (s: number) => number) =>
        idx.reduce((best, s) => (key(s) < key(best) ? s : best));
      switch (policy) {
        case 'fifo':
          return byMin((s) => loadedAt[s]!);
        case 'lru':
          return byMin((s) => lastUse[s]!);
        case 'opt': {
          // prossimo uso più lontano; a parità (mai più usate) la più vecchia in memoria
          const nu = idx.map((s) => nextUse(slots[s]!, i + 1));
          return idx.reduce((best, s) => {
            if (nu[s]! > nu[best]!) return s;
            if (nu[s]! === nu[best]! && loadedAt[s]! < loadedAt[best]!) return s;
            return best;
          });
        }
        case 'clock': {
          // il bit del frame con la lancetta è azzerato a ogni passaggio: termina in ≤ k+1 passi
          while (use[hand] === 1) {
            use[hand] = 0;
            hand = (hand + 1) % k;
          }
          return hand;
        }
      }
    }
  });

  const finalFrames = [...slots];
  return {
    policy,
    frames: k,
    steps,
    faults,
    hits: refs.length - faults,
    hitRate: refs.length === 0 ? 0 : (refs.length - faults) / refs.length,
    finalSet: finalFrames.filter((x): x is number => x !== null).sort((a, b) => a - b),
    finalFrames,
  };
}

export interface BeladyResult {
  /** Frame «piccoli»: con k+1 frame i fault FIFO aumentano. */
  k: number;
  faultsK: number;
  faultsK1: number;
}

/** Cerca la prima anomalia di Belady (FIFO) per k = 1..maxFrames−1; null se assente. */
export function beladyAnomaly(refs: readonly number[], maxFrames = 6): BeladyResult | null {
  for (let k = 1; k < maxFrames; k++) {
    const a = simulate(refs, k, 'fifo').faults;
    const b = simulate(refs, k + 1, 'fifo').faults;
    if (b > a) return { k, faultsK: a, faultsK1: b };
  }
  return null;
}

// --- Tempo di accesso effettivo (EAT) --------------------------------------------------------

export type TimeUnit = 'ns' | 'us' | 'ms';
const NS_PER: Record<TimeUnit, number> = { ns: 1, us: 1e3, ms: 1e6 };

/** Converte un tempo in nanosecondi. */
export function toNs(value: number, unit: TimeUnit): number {
  return value * NS_PER[unit];
}

/** p = 1/n (es. «1 fault ogni n accessi»). */
export function pFromOneIn(n: number): number {
  if (!(n > 0)) throw new Error('n deve essere positivo');
  return 1 / n;
}

/** p da percentuale (0.05 % → 0.0005). */
export function pFromPercent(percent: number): number {
  return percent / 100;
}

/** EAT = p·tFault + (1−p)·tMem; i due tempi devono avere la stessa unità. */
export function eat(p: number, tMem: number, tFault: number): number {
  if (p < 0 || p > 1) throw new Error('p deve essere in [0, 1]');
  return p * tFault + (1 - p) * tMem;
}

/** Massimo p tale che EAT ≤ (1 + slowdown)·tMem (slowdown frazionario, es. 0.1 = +10 %). */
export function maxFaultRate(tMem: number, tFault: number, slowdown: number): number {
  if (!(tFault > tMem)) throw new Error('tFault deve superare tMem');
  return (slowdown * tMem) / (tFault - tMem);
}
