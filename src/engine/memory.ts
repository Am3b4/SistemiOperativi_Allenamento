// Motore per Lez. 2.4–2.5: rilocazione base/bounds, allocazione contigua, segmentazione, paginazione.
// TypeScript puro, senza dipendenze UI/storage.

// --- Unità binarie ---------------------------------------------------------------------------

export const KiB = 1024;
export const MiB = 1024 ** 2;
export const GiB = 1024 ** 3;
export const TiB = 1024 ** 4;

const UNITS: [string, number][] = [
  ['TiB', TiB],
  ['GiB', GiB],
  ['MiB', MiB],
  ['KiB', KiB],
  ['B', 1],
];

/** Dimensione con l'unità binaria più grande che dà un valore intero (es. 4194304 → "4 MiB"). */
export function formatBytes(n: number): string {
  if (n === 0) return '0 B';
  for (const [u, f] of UNITS) if (n % f === 0) return `${n / f} ${u}`;
  return `${n} B`;
}

/** log2 esatto per potenze di 2; `null` altrimenti. */
export function log2Exact(n: number): number | null {
  if (!Number.isInteger(n) || n < 1) return null;
  const l = Math.round(Math.log2(n));
  return 2 ** l === n ? l : null;
}

export const isPow2 = (n: number): boolean => log2Exact(n) !== null;

// --- Rilocazione base/bounds -----------------------------------------------------------------

export type RelocResult = { ok: true; value: number } | { ok: false };

/** Logico → fisico. Valido se 0 ≤ logico < bounds; fisico = base + logico. */
export function toPhysical(base: number, bounds: number, logical: number): RelocResult {
  if (logical < 0 || logical >= bounds) return { ok: false };
  return { ok: true, value: base + logical };
}

/** Fisico → logico. Valido se l'indirizzo cade in [base, base + bounds). */
export function toLogical(base: number, bounds: number, physical: number): RelocResult {
  const l = physical - base;
  if (l < 0 || l >= bounds) return { ok: false };
  return { ok: true, value: l };
}

// --- Allocazione contigua --------------------------------------------------------------------

export type FitPolicy = 'first' | 'best' | 'worst' | 'next';

/** Buco libero: indirizzo iniziale e dimensione (stessa unità). La lista è in ordine di indirizzo. */
export interface Hole {
  start: number;
  size: number;
}

export interface AllocResult {
  /** Indice del buco scelto (nella lista in ingresso) o −1 se nessun buco basta. */
  index: number;
  /** Indirizzo assegnato (inizio del buco scelto). */
  address: number | null;
  /** Lista dopo l'allocazione (buco esaurito rimosso, residuo mantiene la posizione). */
  holes: Hole[];
}

/**
 * Alloca `request` con la politica data. Il blocco è preso dall'inizio del buco.
 * Spareggi: first/best/worst scelgono il primo buco (indirizzo minore) a parità.
 * Convenzione next-fit: la ricerca parte dal buco SUCCESSIVO a quello usato per ultimo
 * (`lastIndex`, indice nella lista in ingresso) e prosegue circolarmente, includendo infine lastIndex.
 * Senza `lastIndex` parte dall'inizio.
 */
export function allocate(
  holes: readonly Hole[],
  request: number,
  policy: FitPolicy,
  lastIndex = -1,
): AllocResult {
  const n = holes.length;
  let pick = -1;
  if (policy === 'next') {
    const s = (lastIndex + 1) % Math.max(n, 1);
    for (let k = 0; k < n; k++) {
      const i = (s + k) % n;
      if (holes[i]!.size >= request) {
        pick = i;
        break;
      }
    }
  } else {
    for (let i = 0; i < n; i++) {
      const sz = holes[i]!.size;
      if (sz < request) continue;
      if (pick < 0) pick = i;
      else if (policy === 'best' && sz < holes[pick]!.size) pick = i;
      else if (policy === 'worst' && sz > holes[pick]!.size) pick = i;
      if (policy === 'first') break;
    }
  }
  return allocateAt(holes, request, pick);
}

/** Alloca forzando il buco `index` (−1 = fallimento). */
export function allocateAt(holes: readonly Hole[], request: number, index: number): AllocResult {
  if (index < 0 || holes[index]!.size < request) {
    return { index: -1, address: null, holes: holes.map((h) => ({ ...h })) };
  }
  const out: Hole[] = [];
  holes.forEach((h, i) => {
    if (i !== index) out.push({ ...h });
    else if (h.size > request) out.push({ start: h.start + request, size: h.size - request });
  });
  return { index, address: holes[index]!.start, holes: out };
}

export interface SeqResult {
  /** Per ogni richiesta: indirizzo assegnato o null. */
  addresses: (number | null)[];
  holes: Hole[];
}

/** Sequenza di richieste (le non soddisfacibili sono scartate e non spostano il puntatore next-fit). */
export function allocateSequence(
  holes: readonly Hole[],
  requests: readonly number[],
  policy: FitPolicy,
): SeqResult {
  let cur = holes.map((h) => ({ ...h }));
  let last = -1;
  const addresses: (number | null)[] = [];
  for (const q of requests) {
    const res = allocate(cur, q, policy, last);
    addresses.push(res.address);
    if (res.index >= 0) {
      // Dopo l'allocazione il buco residuo (se c'è) occupa ancora la posizione `index`;
      // se il buco è sparito, l'ultimo indice utile è quello precedente.
      const gone = res.holes.length < cur.length;
      last = gone ? res.index - 1 : res.index;
      cur = res.holes;
    }
  }
  return { addresses, holes: cur };
}

export const totalFree = (holes: readonly Hole[]): number => holes.reduce((a, h) => a + h.size, 0);
export const largestHole = (holes: readonly Hole[]): number =>
  holes.reduce((a, h) => Math.max(a, h.size), 0);

/** Frammentazione esterna rispetto a una richiesta: libero totale sufficiente ma nessun buco. */
export function externalFragmentation(holes: readonly Hole[], request: number): boolean {
  return totalFree(holes) >= request && largestHole(holes) < request;
}

// --- Segmentazione (stile OSTEP) --------------------------------------------------------------

export interface Segment {
  base: number;
  size: number;
  /** Lo stack cresce verso indirizzi più bassi. */
  growsDown: boolean;
}

export interface SegConfig {
  /** Bit totali dell'indirizzo virtuale. */
  addrBits: number;
  /** Bit alti che selezionano il segmento. */
  segBits: number;
  /** Segmenti per numero (0 = code, 1 = heap, 2 = stack…); assenti = non validi. */
  segments: Record<number, Segment | undefined>;
}

export type SegResult =
  | { ok: true; segment: number; offset: number; physical: number }
  | { ok: false; segment: number; offset: number };

export const segMaxSize = (c: Pick<SegConfig, 'addrBits' | 'segBits'>): number =>
  2 ** (c.addrBits - c.segBits);

/** Traduzione virtuale → fisico. Stack: fisico = base + (offset − maxSize), valido se maxSize − offset ≤ size. */
export function translateSegment(c: SegConfig, vaddr: number): SegResult {
  const offBits = c.addrBits - c.segBits;
  const maxSize = 2 ** offBits;
  const segment = Math.floor(vaddr / maxSize);
  const offset = vaddr % maxSize;
  const seg = c.segments[segment];
  if (!seg) return { ok: false, segment, offset };
  if (seg.growsDown) {
    const neg = offset - maxSize;
    if (-neg > seg.size) return { ok: false, segment, offset };
    return { ok: true, segment, offset, physical: seg.base + neg };
  }
  if (offset >= seg.size) return { ok: false, segment, offset };
  return { ok: true, segment, offset, physical: seg.base + offset };
}

// --- Paginazione -----------------------------------------------------------------------------

export function vpnOf(vaddr: number, pageSize: number): number {
  return Math.floor(vaddr / pageSize);
}
export function offsetOf(vaddr: number, pageSize: number): number {
  return vaddr % pageSize;
}
/** Fisico = frame · page + offset. */
export function pagePhysical(frame: number, pageSize: number, offset: number): number {
  return frame * pageSize + offset;
}

/** Traduzione con page table `frames[vpn]` (undefined/null = pagina non valida). */
export function translatePage(
  vaddr: number,
  pageSize: number,
  table: Readonly<Record<number, number | null | undefined>>,
): { vpn: number; offset: number; frame: number | null; physical: number | null } {
  const vpn = vpnOf(vaddr, pageSize);
  const offset = offsetOf(vaddr, pageSize);
  const frame = table[vpn] ?? null;
  return {
    vpn,
    offset,
    frame,
    physical: frame === null ? null : pagePhysical(frame, pageSize, offset),
  };
}

/** Numero di pagine di uno spazio di `spaceBytes` (arrotondato per eccesso). */
export function numPages(spaceBytes: number, pageSize: number): number {
  return Math.ceil(spaceBytes / pageSize);
}

/** Bit di offset e di VPN per indirizzi a `addrBits` bit e pagine potenza di 2. */
export function pageBits(
  addrBits: number,
  pageSize: number,
): { offsetBits: number; vpnBits: number } {
  const offsetBits = log2Exact(pageSize);
  if (offsetBits === null) throw new Error('Dimensione di pagina non potenza di 2');
  return { offsetBits, vpnBits: addrBits - offsetBits };
}

/** Dimensione (byte) della page table lineare = (2^addrBits / pageSize) · pteSize. */
export function linearTableBytes(addrBits: number, pageSize: number, pteSize: number): number {
  return (2 ** addrBits / pageSize) * pteSize;
}

/** Numero di frame della memoria fisica. */
export const numFrames = (physBytes: number, pageSize: number): number =>
  Math.floor(physBytes / pageSize);
