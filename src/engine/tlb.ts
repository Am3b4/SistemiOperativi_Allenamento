// Motore puro per la Lez. 2.6: EMAT con TLB, page table multilivello, hit/miss TLB su un array.
// Unità binarie (KiB/MiB), tempi in ns. Nessuna dipendenza da UI/DOM/storage.

const isPow2 = (x: number) => Number.isInteger(x) && x >= 1 && (x & (x - 1)) === 0;
const log2 = (x: number) => Math.round(Math.log2(x));

// ───────────────────────────── EMAT ─────────────────────────────

function checkEmat(h: number, levels: number) {
  if (!(h >= 0 && h <= 1)) throw new Error("Hit rate fuori dall'intervallo [0, 1]");
  if (!Number.isInteger(levels) || levels < 1) throw new Error('Servono almeno 1 livello');
}

/** Tempo di un accesso con TLB hit: ricerca TLB + accesso al dato. */
export function ematHit(tTlb: number, tMem: number): number {
  return tTlb + tMem;
}

/** Tempo di un accesso con TLB miss: ricerca TLB + `levels` accessi alla page table + dato. */
export function ematMiss(tTlb: number, tMem: number, levels = 1): number {
  return tTlb + (levels + 1) * tMem;
}

/**
 * EMAT = h·(t_TLB + t_M) + (1−h)·(t_TLB + (L+1)·t_M).
 * Ipotesi: la TLB si consulta sempre prima; page table in RAM; nessun page fault; L=1 è la formula base.
 */
export function emat(h: number, tTlb: number, tMem: number, levels = 1): number {
  checkEmat(h, levels);
  return h * ematHit(tTlb, tMem) + (1 - h) * ematMiss(tTlb, tMem, levels);
}

/** Hit rate necessario per ottenere l'EMAT `target` (può uscire da [0,1] se irraggiungibile). */
export function hitRateFor(target: number, tTlb: number, tMem: number, levels = 1): number {
  if (!Number.isInteger(levels) || levels < 1) throw new Error('Servono almeno 1 livello');
  const hit = ematHit(tTlb, tMem);
  const miss = ematMiss(tTlb, tMem, levels);
  if (miss === hit) throw new Error('Hit e miss hanno lo stesso costo: hit rate indeterminato');
  return (miss - target) / (miss - hit);
}

// ───────────────────────────── page table multilivello ─────────────────────────────

export interface PtParams {
  /** Bit dell'indirizzo virtuale. */
  vaBits: number;
  /** Dimensione pagina in byte (potenza di 2). */
  pageBytes: number;
  /** Dimensione di una PTE in byte (potenza di 2). */
  pteBytes: number;
}

export interface PtGeometry extends PtParams {
  offsetBits: number;
  vpnBits: number;
  /** PTE contenute in una pagina. */
  entriesPerPage: number;
  /** Bit di indice di una tabella piena: log2(entry per pagina). */
  fullIndexBits: number;
  /** ⌈vpnBits / fullIndexBits⌉. */
  levels: number;
  /** Bit di indice per livello, dal più esterno al più interno (il più esterno prende il resto). */
  bitsPerLevel: number[];
}

/** Geometria della page table: i livelli interni usano tutti i bit possibili, l'esterno il resto. */
export function ptGeometry(p: PtParams): PtGeometry {
  if (!isPow2(p.pageBytes) || !isPow2(p.pteBytes))
    throw new Error('Pagina e PTE devono essere potenze di 2');
  if (p.pteBytes >= p.pageBytes) throw new Error('La PTE deve essere più piccola della pagina');
  const offsetBits = log2(p.pageBytes);
  const vpnBits = p.vaBits - offsetBits;
  if (vpnBits < 1) throw new Error('Indirizzo virtuale troppo corto per la pagina');
  const entriesPerPage = p.pageBytes / p.pteBytes;
  const fullIndexBits = log2(entriesPerPage);
  const levels = Math.ceil(vpnBits / fullIndexBits);
  const top = vpnBits - fullIndexBits * (levels - 1);
  const bitsPerLevel = [top, ...Array<number>(levels - 1).fill(fullIndexBits)];
  return { ...p, offsetBits, vpnBits, entriesPerPage, fullIndexBits, levels, bitsPerLevel };
}

/** Dimensione della page table lineare: 2^VPN entry da `pteBytes`. */
export function linearTableBytes(g: PtParams | PtGeometry): number {
  const gg = 'vpnBits' in g ? g : ptGeometry(g);
  return 2 ** gg.vpnBits * gg.pteBytes;
}

export interface MultiLevelUsage {
  /** Numero di tabelle per livello, dal più esterno al più interno. */
  tablesPerLevel: number[];
  totalTables: number;
  totalBytes: number;
}

/**
 * Memoria della page table multilivello per un processo che usa `usedPages` pagine virtuali
 * contigue a partire dalla pagina 0. Ipotesi: ogni tabella (anche quella esterna) occupa una pagina
 * intera e vengono allocate solo le tabelle raggiunte da pagine usate.
 */
export function multiLevelUsage(g: PtGeometry, usedPages: number): MultiLevelUsage {
  if (!Number.isInteger(usedPages) || usedPages < 1) throw new Error('Servono pagine usate ≥ 1');
  if (usedPages > 2 ** g.vpnBits) throw new Error('Più pagine usate di quelle indirizzabili');
  if (g.levels === 1) {
    // Un solo livello: l'intera tabella lineare è allocata comunque.
    const bytes = linearTableBytes(g);
    return { tablesPerLevel: [1], totalTables: 1, totalBytes: bytes };
  }
  const tables: number[] = [];
  let n = usedPages;
  for (let l = 0; l < g.levels; l++) {
    n = Math.ceil(n / g.entriesPerPage);
    tables.unshift(n);
  }
  tables[0] = 1;
  const totalTables = tables.reduce((a, b) => a + b, 0);
  return { tablesPerLevel: tables, totalTables, totalBytes: totalTables * g.pageBytes };
}

// ───────────────────────────── TLB su un array ─────────────────────────────

export interface ArrayAccess {
  /** Indirizzo virtuale del primo elemento. */
  base: number;
  elemBytes: number;
  /** Numero di elementi letti in una scansione. */
  count: number;
  /** Passo in elementi tra due letture consecutive (default 1). */
  stride?: number;
  pageBytes: number;
  /** Entry della TLB (LRU); omesso = capienza illimitata. */
  tlbEntries?: number;
  /** Numero di scansioni consecutive (default 1); la TLB parte vuota solo alla prima. */
  passes?: number;
}

export interface ArrayResult {
  accesses: number;
  hits: number;
  misses: number;
  /** Hit rate in [0, 1]. */
  hitRate: number;
  missesPerPass: number[];
  /** Pagine distinte toccate in una scansione. */
  distinctPages: number;
}

/** Simula la TLB (inizialmente vuota, LRU) su letture ripetute di un array. */
export function simulateArray(a: ArrayAccess): ArrayResult {
  const stride = a.stride ?? 1;
  const passes = a.passes ?? 1;
  const cap = a.tlbEntries ?? Infinity;
  if (a.count < 1 || stride < 1 || passes < 1) throw new Error('Parametri non validi');
  if (a.pageBytes < 1 || a.elemBytes < 1) throw new Error('Dimensioni non valide');
  if (cap < 1) throw new Error('La TLB deve avere almeno 1 entry');
  const tlb = new Map<number, true>(); // l'ordine di inserimento è l'ordine LRU
  const missesPerPass: number[] = [];
  const touched = new Set<number>();
  let hits = 0;
  let misses = 0;
  for (let p = 0; p < passes; p++) {
    let m = 0;
    for (let i = 0; i < a.count; i++) {
      const page = Math.floor((a.base + i * stride * a.elemBytes) / a.pageBytes);
      if (p === 0) touched.add(page);
      if (tlb.has(page)) {
        hits++;
        tlb.delete(page);
      } else {
        misses++;
        m++;
        if (tlb.size >= cap) tlb.delete(tlb.keys().next().value as number);
      }
      tlb.set(page, true);
    }
    missesPerPass.push(m);
  }
  const accesses = a.count * passes;
  return {
    accesses,
    hits,
    misses,
    hitRate: hits / accesses,
    missesPerPass,
    distinctPages: touched.size,
  };
}
