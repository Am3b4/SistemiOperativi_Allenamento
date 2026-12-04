// Motore dei file system (Lez. 4.4, 4.5, 4.5b): tabelle fd/open file, geometria inode,
// layout su disco e conteggio dei blocchi letti/scritti. TypeScript puro e deterministico.

// --- 4.4: descrittori, open file table, link count ----------------------------------------------

export type Proc = 'P' | 'F';

export type FdOp =
  | { op: 'open'; p: Proc; file: string }
  | { op: 'read'; p: Proc; fd: number; n: number }
  | { op: 'write'; p: Proc; fd: number; n: number }
  | { op: 'lseek'; p: Proc; fd: number; pos: number }
  | { op: 'dup'; p: Proc; fd: number }
  | { op: 'dup2'; p: Proc; fd: number; newfd: number }
  | { op: 'close'; p: Proc; fd: number }
  | { op: 'fork' }
  | { op: 'link'; p: Proc; from: string; to: string }
  | { op: 'symlink'; p: Proc; target: string; name: string }
  | { op: 'unlink'; p: Proc; name: string };

export interface FdFile {
  name: string;
  size: number;
}

/** Modelli sbagliati (per i distrattori): ogni flag disattiva/attiva una regola. */
export interface FdSimOptions {
  /** fork: il figlio condivide le voci della open file table (default true). */
  shareOnFork?: boolean;
  /** dup/dup2: stessa voce della open file table (default true). */
  shareOnDup?: boolean;
  /** Errore: due open dello stesso file condividono la voce (default false). */
  shareOnOpen?: boolean;
  /** Errore: un link simbolico incrementa il link count dell'inode (default false). */
  symlinkCounts?: boolean;
}

export interface FdInode {
  id: number;
  size: number;
  links: number;
  /** Ancora presente su disco: links > 0 oppure aperto da qualche fd. */
  alive: boolean;
}

export interface FdSimResult {
  /** Valore restituito da ogni operazione (fork: 0). */
  rets: number[];
  fdTables: Record<Proc, Record<number, { inode: number; offset: number }>>;
  /** Inode i+1 = i-esimo file iniziale. */
  inodes: FdInode[];
}

interface Entry {
  inode: number;
  offset: number;
}

const STD_FDS = [0, 1, 2];

function lowestFree(t: Map<number, Entry>): number {
  let i = 0;
  while (t.has(i)) i++;
  return i;
}

/** Esegue le operazioni nell'ordine dato. Errori d'uso (fd non aperto, ecc.) → eccezione. */
export function simulateFd(files: FdFile[], ops: FdOp[], opt: FdSimOptions = {}): FdSimResult {
  const o = {
    shareOnFork: true,
    shareOnDup: true,
    shareOnOpen: false,
    symlinkCounts: false,
    ...opt,
  };
  const sizes = files.map((f) => f.size);
  const links = files.map(() => 1);
  const names = new Map(files.map((f, i) => [f.name, i + 1]));
  const syms = new Map<string, string>();
  const tables: Record<Proc, Map<number, Entry>> = { P: new Map(), F: new Map() };
  for (const fd of STD_FDS) tables.P.set(fd, { inode: -1, offset: 0 });
  let forked = false;
  const rets: number[] = [];

  const table = (p: Proc) => {
    if (p === 'F' && !forked) throw new Error('Il figlio non esiste prima della fork');
    return tables[p];
  };
  const entry = (p: Proc, fd: number): Entry => {
    const e = table(p).get(fd);
    if (!e) throw new Error(`fd ${fd} non aperto`);
    return e;
  };
  const resolve = (name: string): number | null => {
    const direct = names.get(name);
    if (direct !== undefined) return direct;
    const t = syms.get(name);
    return t !== undefined ? (names.get(t) ?? null) : null;
  };
  const sharedOpen = (inode: number): Entry | undefined => {
    for (const t of [tables.P, tables.F])
      for (const e of t.values()) if (e.inode === inode) return e;
    return undefined;
  };

  for (const op of ops) {
    let ret = 0;
    switch (op.op) {
      case 'open': {
        const ino = resolve(op.file);
        if (ino === null) {
          ret = -1;
          break;
        }
        const t = table(op.p);
        ret = lowestFree(t);
        t.set(ret, (o.shareOnOpen ? sharedOpen(ino) : undefined) ?? { inode: ino, offset: 0 });
        break;
      }
      case 'read': {
        const e = entry(op.p, op.fd);
        ret = Math.max(0, Math.min(op.n, sizes[e.inode - 1]! - e.offset));
        e.offset += ret;
        break;
      }
      case 'write': {
        const e = entry(op.p, op.fd);
        e.offset += op.n;
        sizes[e.inode - 1] = Math.max(sizes[e.inode - 1]!, e.offset);
        ret = op.n;
        break;
      }
      case 'lseek':
        entry(op.p, op.fd).offset = op.pos;
        ret = op.pos;
        break;
      case 'dup': {
        const e = entry(op.p, op.fd);
        const t = table(op.p);
        ret = lowestFree(t);
        t.set(ret, o.shareOnDup ? e : { ...e });
        break;
      }
      case 'dup2': {
        const e = entry(op.p, op.fd);
        const t = table(op.p);
        if (op.fd !== op.newfd) t.set(op.newfd, o.shareOnDup ? e : { ...e });
        ret = op.newfd;
        break;
      }
      case 'close':
        entry(op.p, op.fd);
        table(op.p).delete(op.fd);
        break;
      case 'fork': {
        if (forked) throw new Error('Una sola fork supportata');
        forked = true;
        for (const [fd, e] of tables.P) tables.F.set(fd, o.shareOnFork ? e : { ...e });
        break;
      }
      case 'link': {
        const ino = names.get(op.from);
        if (ino === undefined || names.has(op.to)) {
          ret = -1;
          break;
        }
        names.set(op.to, ino);
        links[ino - 1]!++;
        break;
      }
      case 'symlink': {
        syms.set(op.name, op.target);
        if (o.symlinkCounts) {
          const ino = names.get(op.target);
          if (ino !== undefined) links[ino - 1]!++;
        }
        break;
      }
      case 'unlink': {
        const ino = names.get(op.name);
        if (ino !== undefined) {
          names.delete(op.name);
          links[ino - 1]!--;
        } else if (syms.has(op.name)) {
          const t = syms.get(op.name)!;
          syms.delete(op.name);
          const tino = names.get(t);
          if (o.symlinkCounts && tino !== undefined) links[tino - 1]!--;
        } else ret = -1;
        break;
      }
    }
    rets.push(ret);
  }

  const snap = (t: Map<number, Entry>) =>
    Object.fromEntries([...t].map(([fd, e]) => [fd, { inode: e.inode, offset: e.offset }]));
  const openInodes = new Set<number>();
  for (const t of [tables.P, tables.F]) for (const e of t.values()) openInodes.add(e.inode);
  return {
    rets,
    fdTables: { P: snap(tables.P), F: snap(tables.F) },
    inodes: files.map((_, i) => ({
      id: i + 1,
      size: sizes[i]!,
      links: links[i]!,
      alive: links[i]! > 0 || openInodes.has(i + 1),
    })),
  };
}

// --- 4.5: inode, puntatori, dimensioni ---------------------------------------------------------

export interface InodeGeom {
  blockSize: number;
  ptrSize: number;
  /** Puntatori diretti. */
  direct: number;
  /** Livelli di indirezione disponibili: 0 nessuno, 1 singolo, 2 doppio, 3 triplo. */
  levels: 0 | 1 | 2 | 3;
}

export const KiB = 1024;
export const MiB = KiB * 1024;
export const GiB = MiB * 1024;
export const TiB = GiB * 1024;

export function ptrsPerBlock(g: InodeGeom): number {
  return Math.floor(g.blockSize / g.ptrSize);
}

/** Blocchi di dati indirizzabili: D + P + P² + … (fino ai livelli disponibili). */
export function maxBlocks(g: InodeGeom): number {
  const p = ptrsPerBlock(g);
  let tot = g.direct;
  for (let i = 1; i <= g.levels; i++) tot += p ** i;
  return tot;
}

export function maxFileBytes(g: InodeGeom): number {
  return maxBlocks(g) * g.blockSize;
}

/** Livello che serve il blocco logico `i`: 0 diretto, 1..3 indiretto; null se oltre il massimo. */
export function levelOfBlock(g: InodeGeom, i: number): number | null {
  if (i < 0) return null;
  if (i < g.direct) return 0;
  const p = ptrsPerBlock(g);
  let rest = i - g.direct;
  for (let l = 1; l <= g.levels; l++) {
    if (rest < p ** l) return l;
    rest -= p ** l;
  }
  return null;
}

export function levelOfByte(g: InodeGeom, byte: number): number | null {
  return levelOfBlock(g, Math.floor(byte / g.blockSize));
}

/** Blocchi di puntatori attraversati per raggiungere il blocco logico `i` (identificatori). */
export function pointerBlocksOf(g: InodeGeom, i: number): string[] {
  const l = levelOfBlock(g, i);
  if (l === null) throw new Error('Blocco oltre la dimensione massima');
  if (l === 0) return [];
  const p = ptrsPerBlock(g);
  let rest = i - g.direct;
  for (let k = 1; k < l; k++) rest -= p ** k;
  // rest in [0, p^l): al livello j (1..l) il blocco è identificato dal prefisso di rest
  const ids: string[] = [];
  for (let j = 1; j <= l; j++) ids.push(`L${l}:${j}:${Math.floor(rest / p ** (l - j + 1))}`);
  return ids;
}

/** Accessi a blocchi per leggere il blocco logico `i` con l'inode già in memoria. */
export function accessesForBlock(g: InodeGeom, i: number): number {
  return pointerBlocksOf(g, i).length + 1;
}

/** Blocchi letti da un'unica read di `k` blocchi dal blocco logico `first` (puntatori letti una volta). */
export function readBlocksCount(g: InodeGeom, first: number, k: number): number {
  const ptrs = new Set<string>();
  for (let i = first; i < first + k; i++) for (const id of pointerBlocksOf(g, i)) ptrs.add(id);
  return k + ptrs.size;
}

export interface InodeLoc {
  block: number;
  offset: number;
  /** Settore assoluto (numerazione da 0) che contiene l'inizio dell'inode. */
  sector: number;
}

/** Posizione dell'inode `n` (numerato da 0) in una tabella che inizia al blocco `tableStart`. */
export function inodeLocation(
  n: number,
  tableStart: number,
  inodeSize: number,
  blockSize: number,
  sectorSize = 512,
): InodeLoc {
  const byte = n * inodeSize;
  const block = tableStart + Math.floor(byte / blockSize);
  const offset = byte % blockSize;
  return {
    block,
    offset,
    sector: block * (blockSize / sectorSize) + Math.floor(offset / sectorSize),
  };
}

// --- 4.5: layout (stile vsfs) --------------------------------------------------------------------

export interface LayoutParams {
  totalBlocks: number;
  blockSize: number;
  inodes: number;
  inodeSize: number;
}

export interface Layout {
  inodesPerBlock: number;
  inodeBitmapBlocks: number;
  dataBitmapBlocks: number;
  inodeTableBlocks: number;
  /** Primi blocchi: superblock = 0, inode bitmap, data bitmap, inode table, data region. */
  inodeBitmapStart: number;
  dataBitmapStart: number;
  inodeTableStart: number;
  dataStart: number;
  dataBlocks: number;
  /** Blocchi occupati dai metadati (superblock incluso). */
  metadataBlocks: number;
}

/** Layout con data bitmap di un bit per blocco della data region (dimensione minima, punto fisso). */
export function computeLayout(p: LayoutParams): Layout {
  const bits = p.blockSize * 8;
  const inodesPerBlock = Math.floor(p.blockSize / p.inodeSize);
  const inodeTableBlocks = Math.ceil(p.inodes / inodesPerBlock);
  const inodeBitmapBlocks = Math.ceil(p.inodes / bits);
  let db = 1;
  for (; db < p.totalBlocks; db++) {
    const data = p.totalBlocks - 1 - inodeBitmapBlocks - db - inodeTableBlocks;
    if (Math.ceil(data / bits) <= db) break;
  }
  const dataStart = 1 + inodeBitmapBlocks + db + inodeTableBlocks;
  if (dataStart >= p.totalBlocks) throw new Error('Disco troppo piccolo per i metadati');
  return {
    inodesPerBlock,
    inodeBitmapBlocks,
    dataBitmapBlocks: db,
    inodeTableBlocks,
    inodeBitmapStart: 1,
    dataBitmapStart: 1 + inodeBitmapBlocks,
    inodeTableStart: 1 + inodeBitmapBlocks + db,
    dataStart,
    dataBlocks: p.totalBlocks - dataStart,
    metadataBlocks: dataStart,
  };
}

/** Numero massimo di file non vuoti: ogni file richiede un inode e almeno un blocco dati. */
export function maxFiles(p: LayoutParams): number {
  const l = computeLayout(p);
  return Math.min(p.inodes, l.dataBlocks);
}

// --- 4.5b: blocchi letti/scritti dalle chiamate (regole del conteggio) -------------------------

export interface IoGeom {
  tableStart: number;
  inodesPerBlock: number;
  inodeBitmap: number;
  dataBitmap: number;
}

export interface IoDir {
  inode: number;
  /** Blocco dati della directory. */
  data: number;
}

const bid = (n: number) => `b${n}`;
export const inodeBlockId = (g: IoGeom, n: number): string =>
  bid(g.tableStart + Math.floor(n / g.inodesPerBlock));

function uniq(xs: string[], cached: ReadonlySet<string>): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const x of xs) {
    if (seen.has(x)) continue;
    seen.add(x);
    if (!cached.has(x)) out.push(x);
  }
  return out;
}

const NONE: ReadonlySet<string> = new Set();

/** Blocchi toccati dalla risoluzione di un percorso (inode e dati di ogni directory, inode finale). */
export function lookupBlocks(g: IoGeom, dirs: IoDir[], target?: number): string[] {
  const xs: string[] = [];
  for (const d of dirs) xs.push(inodeBlockId(g, d.inode), bid(d.data));
  if (target !== undefined) xs.push(inodeBlockId(g, target));
  return xs;
}

/** Letture di `open(path)`: ogni blocco al più una volta per chiamata, esclusi quelli in cache. */
export function ioOpen(
  g: IoGeom,
  dirs: IoDir[],
  inode: number,
  cached: ReadonlySet<string> = NONE,
): string[] {
  return uniq(lookupBlocks(g, dirs, inode), cached);
}

export interface IoCount {
  reads: string[];
  writes: string[];
}

/** `creat(path)`: percorso fino alla directory padre, inode bitmap, blocco del nuovo inode. */
export function ioCreate(
  g: IoGeom,
  parents: IoDir[],
  newInode: number,
  cached: ReadonlySet<string> = NONE,
): IoCount {
  const reads = uniq(
    [...lookupBlocks(g, parents), bid(g.inodeBitmap), inodeBlockId(g, newInode)],
    cached,
  );
  const last = parents[parents.length - 1]!;
  const writes = uniq(
    [bid(g.inodeBitmap), inodeBlockId(g, newInode), bid(last.data), inodeBlockId(g, last.inode)],
    NONE,
  );
  return { reads, writes };
}

export type WriteKind = 'append' | 'overwrite' | 'partial';

/** `write` su file già aperto (inode in memoria) di `k` blocchi; `partial` = un blocco a metà. */
export function ioWrite(kind: WriteKind, k: number): { reads: number; writes: number } {
  if (kind === 'append') return { reads: 1, writes: k + 2 }; // data bitmap R/W, k dati, inode
  if (kind === 'overwrite') return { reads: 0, writes: k + 1 }; // k dati + inode (tempi)
  return { reads: 1, writes: 2 }; // legge il blocco, poi dato + inode
}

/** Scritture con journal: TxB + J blocchi + TxE nel journal, poi J di checkpoint (+ dati fuori journal). */
export function journalWrites(
  metaBlocks: number,
  dataBlocks: number,
  mode: 'metadata' | 'data',
): number {
  const journaled = mode === 'data' ? metaBlocks + dataBlocks : metaBlocks;
  const outside = mode === 'data' ? 0 : dataBlocks;
  return 2 * journaled + 2 + outside;
}
