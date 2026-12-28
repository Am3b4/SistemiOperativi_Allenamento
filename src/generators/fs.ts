// Generatori della famiglia 'fs' (Lez. 4.4, 4.5, 4.5b): descrittori e link, inode e puntatori,
// layout su disco, blocchi letti/scritti dalle chiamate. Risposte e distrattori vengono da
// `engine/filesystem`; i dati dei programmi sono generati da seed.

import {
  GiB,
  KiB,
  MiB,
  TiB,
  accessesForBlock,
  computeLayout,
  inodeLocation,
  ioCreate,
  ioOpen,
  ioWrite,
  journalWrites,
  levelOfBlock,
  lookupBlocks,
  maxBlocks,
  maxFileBytes,
  maxFiles,
  ptrsPerBlock,
  readBlocksCount,
  simulateFd,
  type FdFile,
  type FdOp,
  type FdSimOptions,
  type FdSimResult,
  type InodeGeom,
  type IoDir,
  type IoGeom,
  type LayoutParams,
  type Proc,
} from '../engine/filesystem';
import type { Difficulty, Generator, Notes, QuestionData } from '../engine/question';
import type { Rng } from '../engine/rng';
import { mdTable, pickDistractors } from './util';

// --- Utilità comuni ----------------------------------------------------------------------------

interface Cand {
  text: string;
  note: string;
}

const GENERIC_NOTE = 'Valore plausibile ma non ottenuto applicando le regole dichiarate.';

/** Risposta e distrattori con nota: prima i candidati (errori tipici), poi i riempitivi. */
function withNotes(
  answer: string,
  cands: Cand[],
  fallbacks: string[],
  r: Rng,
): Pick<QuestionData, 'answer' | 'distractors' | 'notes'> {
  const distractors = pickDistractors(
    answer,
    cands.map((c) => c.text),
    fallbacks,
    r,
  );
  const noteOf = new Map<string, string>();
  for (const c of cands) {
    const k = c.text.trim().toLowerCase();
    if (!noteOf.has(k)) noteOf.set(k, c.note);
  }
  const notes = distractors.map((d) => noteOf.get(d.trim().toLowerCase()) ?? GENERIC_NOTE) as Notes;
  return { answer, distractors, notes };
}

/** Opzioni intere (valori ≥ −1) con candidati annotati. */
function intOptions(
  answer: number,
  cands: { v: number | undefined; note: string }[],
  r: Rng,
  unit = '',
): Pick<QuestionData, 'answer' | 'distractors' | 'notes'> {
  const s = (v: number) => `${v}${unit}`;
  const ok = (v: number | undefined): v is number =>
    v !== undefined && Number.isInteger(v) && v >= -1 && v !== answer;
  const list: Cand[] = cands.filter((c) => ok(c.v)).map((c) => ({ text: s(c.v!), note: c.note }));
  const fb = [1, -1, 2, -2, 3, 4, -3, 5].map((k) => answer + k).filter((v) => v >= 0 || v === -1);
  return withNotes(s(answer), list, fb.map(s), r);
}

const trim2 = (x: number) => Number(x.toFixed(2)).toString();

/** Dimensione in unità binarie (KiB/MiB/GiB/TiB), 2 decimali al massimo. */
export function fmtBin(bytes: number): string {
  const units: [string, number][] = [
    ['TiB', TiB],
    ['GiB', GiB],
    ['MiB', MiB],
    ['KiB', KiB],
  ];
  for (const [u, s] of units) if (bytes >= s) return `${trim2(bytes / s)} ${u}`;
  return `${bytes} B`;
}

/** Stessa quantità con unità decimali (errore KB/KiB). */
function fmtDec(bytes: number): string {
  const units: [string, number][] = [
    ['TB', 1e12],
    ['GB', 1e9],
    ['MB', 1e6],
    ['KB', 1e3],
  ];
  for (const [u, s] of units) if (bytes >= s) return `${trim2(bytes / s)} ${u}`;
  return `${bytes} B`;
}

// --- fs.fd: descrittori, open file table, link -------------------------------------------------

const FILE_POOL = ['dati.txt', 'log.txt', 'nota.txt', 'conf.ini', 'tabella.csv', 'testo.md'];
const LINK_POOL = ['copia.txt', 'alias.txt', 'extra.txt'];

/** Costruttore di programmi: tiene allineati operazioni del motore e righe C mostrate. */
class Prog {
  ops: FdOp[] = [];
  codes: string[] = [];
  tags: (Proc | null)[] = [];
  private vars = new Map<number, string>();
  private count = 0;
  private forked = false;

  constructor(readonly files: FdFile[]) {}

  sim(o?: FdSimOptions): FdSimResult {
    return simulateFd(this.files, this.ops, o);
  }

  name(fd: number): string {
    return this.vars.get(fd) ?? String(fd);
  }

  private add(op: FdOp, code: string): number {
    this.ops.push(op);
    this.codes.push(code);
    this.tags.push(this.forked && op.op !== 'fork' && 'p' in op ? op.p : null);
    return this.sim().rets[this.ops.length - 1]!;
  }

  private newVar(): string {
    return String.fromCharCode(97 + this.count++);
  }

  open(p: Proc, file: string): number {
    const v = this.newVar();
    const fd = this.add({ op: 'open', p, file }, `int ${v} = open("${file}", O_RDWR);`);
    if (fd >= 0) this.vars.set(fd, v);
    return fd;
  }

  dup(p: Proc, fd: number): number {
    const v = this.newVar();
    const nfd = this.add({ op: 'dup', p, fd }, `int ${v} = dup(${this.name(fd)});`);
    if (nfd >= 0) this.vars.set(nfd, v);
    return nfd;
  }

  dup2(p: Proc, fd: number, newfd: number): void {
    this.add({ op: 'dup2', p, fd, newfd }, `dup2(${this.name(fd)}, ${newfd});`);
    this.vars.delete(newfd);
  }

  close(p: Proc, fd: number): void {
    this.add({ op: 'close', p, fd }, `close(${this.name(fd)});`);
    this.vars.delete(fd);
  }

  read(p: Proc, fd: number, n: number): number {
    return this.add({ op: 'read', p, fd, n }, `read(${this.name(fd)}, buf, ${n});`);
  }

  lseek(p: Proc, fd: number, pos: number): void {
    this.add({ op: 'lseek', p, fd, pos }, `lseek(${this.name(fd)}, ${pos}, SEEK_SET);`);
  }

  fork(): void {
    this.ops.push({ op: 'fork' });
    this.codes.push('fork();   /* da qui esistono il padre (P) e il figlio (F) */');
    this.tags.push(null);
    this.forked = true;
  }

  link(p: Proc, from: string, to: string): void {
    this.add({ op: 'link', p, from, to }, `link("${from}", "${to}");`);
  }

  symlink(p: Proc, target: string, name: string): void {
    this.add({ op: 'symlink', p, target, name }, `symlink("${target}", "${name}");`);
  }

  unlink(p: Proc, name: string): void {
    this.add({ op: 'unlink', p, name }, `unlink("${name}");`);
  }

  get forkedYet(): boolean {
    return this.forked;
  }

  /** Programma C; la riga `mark` (indice) riceve il segnaposto. */
  render(mark?: number): string {
    return this.codes
      .map((c, i) => {
        const tag = this.tags[i] ? `  // ${this.tags[i]}` : '';
        const q = i === mark ? '  // <-- ?' : '';
        return `${c}${tag}${q}`.replace(/\*\/\s+\/\/ <-- \?/, '*/  // <-- ?');
      })
      .join('\n');
  }

  /** Traccia testuale dei valori restituiti (per la spiegazione). */
  trace(): string {
    const rets = this.sim().rets;
    return this.codes
      .map((c, i) => {
        const op = this.ops[i]!;
        const tag = this.tags[i] ? ` [${this.tags[i]}]` : '';
        const shows = ['open', 'dup', 'dup2', 'read', 'lseek'].includes(op.op);
        return `- \`${c.replace(/\s*\/\*.*\*\//, '')}\`${tag}${shows ? ` → ${rets[i]}` : ''}`;
      })
      .join('\n');
  }
}

type FdTarget =
  | { kind: 'offset'; p: Proc; fd: number }
  | { kind: 'ret'; i: number }
  | { kind: 'links'; ino: number; file: string };

interface FdScenario {
  prog: Prog;
  target: FdTarget;
  /** Chiamata che restituisce il valore chiesto (solo `ret`). */
  fdnum?: boolean;
}

function scOffset(r: Rng, d: Difficulty): FdScenario {
  const f = r.pick(FILE_POOL);
  const size = d === 3 ? r.int(30, 50) : r.int(50, 90);
  const prog = new Prog([{ name: f, size }]);
  const n = () => r.int(5, d === 3 ? 25 : 20);
  if (d === 1) {
    const a = prog.open('P', f);
    prog.read('P', a, n());
    const b = r.chance(0.5) ? prog.dup('P', a) : prog.open('P', f);
    prog.read('P', b, n());
    prog.read('P', a, n());
    return { prog, target: { kind: 'offset', p: 'P', fd: a } };
  }
  if (d === 2) {
    if (r.chance(0.6)) {
      const a = prog.open('P', f);
      prog.read('P', a, n());
      prog.fork();
      prog.read('F', a, n());
      prog.read('P', a, n());
      return { prog, target: { kind: 'offset', p: r.pick<Proc>(['P', 'F']), fd: a } };
    }
    const a = prog.open('P', f);
    const b = prog.dup('P', a);
    prog.lseek('P', b, r.int(5, 30));
    prog.read('P', a, n());
    return { prog, target: { kind: 'offset', p: 'P', fd: a } };
  }
  const a = prog.open('P', f);
  const b = prog.open('P', f);
  const c = prog.dup('P', b);
  prog.fork();
  prog.read('F', c, n());
  prog.lseek('P', a, r.int(0, size - 1));
  prog.read('F', a, n());
  prog.read('P', b, n());
  const last = prog.ops.length - 1;
  if (r.chance(0.5)) return { prog, target: { kind: 'ret', i: last } };
  return { prog, target: { kind: 'offset', p: r.pick<Proc>(['P', 'F']), fd: r.pick([a, b, c]) } };
}

function scFdNum(r: Rng, d: Difficulty): FdScenario {
  const files = r.shuffle(FILE_POOL).slice(0, 3);
  const prog = new Prog(files.map((name) => ({ name, size: 40 })));
  const steps = d === 2 ? r.int(3, 4) : r.int(5, 7);
  const table = () => Object.keys(prog.sim().fdTables.P).map(Number);
  for (let s = 0; s < steps; s++) {
    const last = s === steps - 1;
    const roll = r.next();
    const t = table();
    if (t.length === 0) {
      prog.open('P', r.pick(files));
      continue;
    }
    if (!last && roll < 0.35 && t.length > 0) prog.close('P', r.pick(t));
    else if (!last && d === 3 && roll < 0.5) prog.dup2('P', r.pick(t), r.int(3, 6));
    else if (roll < 0.75) prog.open('P', r.pick(files));
    else prog.dup('P', r.pick(t));
  }
  if (!['open', 'dup'].includes(prog.ops[prog.ops.length - 1]!.op)) prog.open('P', files[0]!);
  return { prog, target: { kind: 'ret', i: prog.ops.length - 1 }, fdnum: true };
}

function scLinks(r: Rng, d: Difficulty): FdScenario {
  const [a, b, c] = [r.pick(FILE_POOL), ...r.shuffle(LINK_POOL)] as [string, string, string];
  const size = r.int(40, 90);
  const prog = new Prog([{ name: a, size }]);
  const s = 'sym.lnk';
  if (d === 1) {
    prog.link('P', a, b);
    if (r.chance(0.5)) {
      prog.symlink('P', a, s);
    } else {
      prog.link('P', a, c);
      prog.unlink('P', a);
    }
    return { prog, target: { kind: 'links', ino: 1, file: a } };
  }
  if (d === 2) {
    prog.link('P', a, b);
    prog.symlink('P', r.chance(0.5) ? a : b, s);
    prog.unlink('P', a);
    prog.open('P', s);
    return { prog, target: { kind: 'ret', i: prog.ops.length - 1 } };
  }
  if (r.chance(0.5)) {
    const fd = prog.open('P', a);
    if (r.chance(0.5)) prog.link('P', a, b);
    prog.unlink('P', a);
    if (prog.sim().inodes[0]!.links > 0) prog.unlink('P', b);
    prog.read('P', fd, r.int(5, 120));
    return { prog, target: { kind: 'ret', i: prog.ops.length - 1 } };
  }
  prog.link('P', a, b);
  prog.link('P', a, c);
  prog.symlink('P', b, s);
  prog.unlink('P', a);
  prog.unlink('P', b);
  prog.open('P', c);
  return { prog, target: { kind: 'links', ino: 1, file: a } };
}

const FD_ALTS: { o: FdSimOptions; note: string }[] = [
  {
    o: { shareOnFork: false },
    note: 'Dopo la fork padre e figlio avrebbero offset separati; invece condividono la stessa voce della open file table.',
  },
  {
    o: { shareOnDup: false },
    note: "dup() non copia l'offset: il nuovo fd punta alla stessa voce della open file table, quindi lo condivide.",
  },
  {
    o: { shareOnOpen: true },
    note: 'Ogni open() crea una voce nuova nella open file table: due open dello stesso file hanno offset indipendenti.',
  },
  {
    o: { symlinkCounts: true },
    note: 'Un link simbolico ha un inode proprio e non incrementa il link count del file puntato.',
  },
];

function fdValue(s: FdSimResult, t: FdTarget): number | undefined {
  if (t.kind === 'offset') return s.fdTables[t.p][t.fd]?.offset;
  if (t.kind === 'ret') return s.rets[t.i];
  return s.inodes[t.ino - 1]?.links;
}

function genFd(r: Rng, d: Difficulty): QuestionData {
  const sc =
    d === 1
      ? r.pick([scOffset, scOffset, scLinks])(r, d)
      : r.pick([scOffset, scFdNum, scLinks, scOffset])(r, d);
  const { prog, target } = sc;
  const real = prog.sim();
  const answer = fdValue(real, target)!;
  const cands: { v: number | undefined; note: string }[] = [];

  // Errori specifici per tipo di domanda.
  if (target.kind === 'ret' && sc.fdnum) {
    const tbl = Object.keys(prog.sim().fdTables.P).map(Number);
    const before = simulateFd(prog.files, prog.ops.slice(0, target.i)).fdTables.P;
    const maxfd = Math.max(...Object.keys(before).map(Number));
    cands.push({
      v: 3,
      note: 'Ignora le close/dup2 precedenti: il numero restituito è il più basso libero, non necessariamente 3.',
    });
    cands.push({
      v: maxfd + 1,
      note: 'open/dup restituiscono il più basso fd libero, non quello successivo al più alto in uso.',
    });
    cands.push({
      v: tbl.length,
      note: 'Il numero di fd aperti non coincide con il più basso numero libero.',
    });
  }
  if (target.kind === 'ret' && prog.ops[target.i]!.op === 'read') {
    cands.push({
      v: 0,
      note: 'Zero significherebbe fine file già raggiunta prima di questa read.',
    });
    const op = prog.ops[target.i] as Extract<FdOp, { op: 'read' }>;
    cands.push({
      v: op.n,
      note: 'read restituisce i byte realmente letti, al massimo quelli fino a fine file.',
    });
    cands.push({ v: -1, note: "-1 indica un errore; qui l'fd è valido e la read riesce." });
    cands.push({
      v: real.inodes[0]!.size,
      note: 'Confonde la dimensione del file con i byte letti dalla singola chiamata.',
    });
  }
  if (target.kind === 'ret' && prog.ops[target.i]!.op === 'open') {
    cands.push({ v: -1, note: 'La open riesce: il nome si risolve ancora a un inode esistente.' });
    cands.push({
      v: 3,
      note: 'Un link simbolico il cui bersaglio non esiste più (dangling) fa fallire la open con -1.',
    });
  }
  for (const alt of FD_ALTS) cands.push({ v: fdValue(prog.sim(alt.o), target), note: alt.note });
  if (target.kind === 'offset') {
    const total = prog.ops.reduce((s, o) => s + (o.op === 'read' ? o.n : 0), 0);
    cands.push({
      v: total,
      note: 'Somma tutte le read richieste senza considerare offset separati e fine file.',
    });
  }
  if (target.kind === 'offset') {
    cands.push({
      v: 0,
      note: "L'offset non riparte da 0: le read già eseguite sulla stessa voce della open file table lo hanno fatto avanzare.",
    });
    const fdOthers = Object.entries(real.fdTables.P).filter(
      ([k, e]) => Number(k) !== target.fd && e.inode > 0,
    );
    for (const [, e] of fdOthers)
      cands.push({
        v: e.offset,
        note: "È l'offset di un altro descrittore: quel fd ha una voce diversa della open file table.",
      });
    cands.push({
      v: Math.min(real.inodes[0]!.size, answer + 10),
      note: 'Offset oltre quello reale: read non legge byte che non ha richiesto e si ferma a fine file.',
    });
  }
  if (target.kind === 'links') {
    cands.push({
      v: answer + 1,
      note: 'Conta un nome in più (link simbolico o nome già rimosso).',
    });
    cands.push({
      v: answer - 1,
      note: 'Toglie un nome di troppo: ogni unlink ne rimuove uno solo.',
    });
  }
  if (target.kind === 'ret' && prog.ops[target.i]!.op === 'read') {
    // già coperto
  }

  const opts = intOptions(answer, cands, r);
  const files = prog.files.map((f) => `\`${f.name}\` (${f.size} byte, link count 1)`).join(', ');
  const fork = prog.forkedYet
    ? " Dopo la `fork` le righe vengono eseguite una alla volta, nell'ordine mostrato; il tag `P`/`F` indica il processo che le esegue."
    : '';
  const shared =
    'Tutte le open usano `O_RDWR` senza `O_APPEND`; `buf` è abbastanza grande; una open di un nome che non si risolve restituisce -1.';
  let question: string;
  let mark: number | undefined;
  if (target.kind === 'offset') {
    const who = prog.forkedYet ? (target.p === 'P' ? ' del padre' : ' del figlio') : '';
    question = `Al termine, qual è l'offset corrente (in byte) del descrittore \`${prog.name(target.fd)}\`${who}?`;
  } else if (target.kind === 'ret') {
    mark = target.i;
    question = 'Quale valore restituisce la chiamata marcata con `// <-- ?`?';
  } else {
    question = `Al termine, qual è il link count dell'inode originale di \`${target.file}\`?`;
  }
  const stem = [
    `Un processo parte con i descrittori 0, 1 e 2 già aperti (stdin, stdout, stderr). File esistenti: ${files}.${fork} ${shared}`,
    '```c\n' + prog.render(mark) + '\n```',
    question,
  ].join('\n\n');

  const retOp = target.kind === 'ret' ? prog.ops[target.i]!.op : '';
  const hasLinks = prog.ops.some((o) => ['link', 'symlink', 'unlink'].includes(o.op));
  const why =
    target.kind === 'offset'
      ? "L'offset sta nella voce della open file table: i fd che la condividono (dup, fork) vedono lo stesso valore, ogni open() ne crea una nuova; read non va oltre la fine del file."
      : target.kind === 'links'
        ? "Il link count conta i nomi (hard link) dell'inode: link lo incrementa, unlink lo decrementa, symlink non lo tocca."
        : sc.fdnum
          ? "open e dup restituiscono il più basso descrittore libero (0, 1, 2 sono occupati all'inizio)."
          : retOp === 'read' && hasLinks
            ? 'Un inode con link count 0 resta su disco finché è aperto da un fd: la read legge ancora i dati, troncati a fine file.'
            : retOp === 'read'
              ? "read restituisce i byte realmente letti dall'offset della voce condivisa, troncati a fine file; l'offset avanza di altrettanto."
              : 'Un link simbolico segue il nome: se il bersaglio è stato rimosso la open fallisce (-1), con un hard link no.';
  return {
    difficulty: d,
    stem,
    ...opts,
    explanation: `Traccia (valori restituiti):\n${prog.trace()}\n\nRisposta: ${answer}. ${why}`,
    sourceRef: 'Lez. 4.4',
  };
}

// --- fsi.inode ---------------------------------------------------------------------------------

const LEVEL_NAMES = [
  'puntatori diretti',
  'indiretto singolo',
  'indiretto doppio',
  'indiretto triplo',
];

const BEYOND_MAX = 'nessuno: l’offset supera la dimensione massima del file';

function inodeGeom(r: Rng, d: Difficulty): InodeGeom {
  const blockSize = r.pick([1, 2, 4]) * KiB;
  const ptrSize = d === 1 ? 4 : r.pick([4, 8]);
  const direct = r.pick([10, 12, 12, 14]);
  const levels = d === 1 ? 1 : d === 2 ? 2 : 3;
  return { blockSize, ptrSize, direct, levels };
}

function describeGeom(g: InodeGeom): string {
  const names = ['', 'un indiretto singolo', 'singolo e doppio', 'singolo, doppio e triplo'];
  const ind =
    g.levels === 0 ? '' : ` e ${g.levels === 1 ? names[1] : `indiretti ${names[g.levels]}`}`;
  return `blocchi da ${g.blockSize / KiB} KiB, puntatori da ${g.ptrSize} byte, inode con ${g.direct} puntatori diretti${ind}`;
}

function genInode(r: Rng, d: Difficulty): QuestionData {
  const kinds = {
    1: ['ptrs', 'max', 'pos'],
    2: ['max', 'level', 'access', 'pos'],
    3: ['max', 'level', 'access', 'pos', 'access'],
  }[d];
  const kind = r.pick(kinds);
  const g = inodeGeom(r, d);
  const P = ptrsPerBlock(g);
  const B = g.blockSize;

  if (kind === 'ptrs') {
    const o = intOptions(
      P,
      [
        { v: B, note: 'Confonde il numero di puntatori con la dimensione del blocco in byte.' },
        { v: P * g.ptrSize, note: 'Moltiplica invece di dividere: P = B / p.' },
        { v: P / 2, note: 'Divide per una dimensione di puntatore doppia.' },
        { v: P * 2, note: 'Divide per una dimensione di puntatore dimezzata.' },
      ],
      r,
    );
    return {
      difficulty: d,
      stem: `Un file system usa blocchi da ${B / KiB} KiB e puntatori ai blocchi da ${g.ptrSize} byte. Quanti puntatori contiene un blocco di indirezione?`,
      ...o,
      explanation: `P = B / p = ${B} / ${g.ptrSize} = ${P}.`,
      sourceRef: 'Lez. 4.5',
    };
  }

  if (kind === 'max') {
    const g2: InodeGeom = d === 1 ? { ...g, levels: 1 } : g;
    const max = maxFileBytes(g2);
    const Dd = g2.direct;
    let noDirect = 0;
    for (let i = 1; i <= g2.levels; i++) noDirect += P ** i;
    let noTop = Dd;
    for (let i = 1; i < g2.levels; i++) noTop += P ** i;
    const ans = fmtBin(max);
    const o = withNotes(
      ans,
      [
        {
          text: fmtDec(max),
          note: 'Stesso valore espresso in unità decimali (KB/MB/GB): con KiB/MiB/GiB il risultato è diverso.',
        },
        { text: fmtBin(noDirect * B), note: 'Dimentica i puntatori diretti.' },
        {
          text: fmtBin(noTop * B),
          note: `Ignora il livello di indirezione più profondo (manca il termine P^${g2.levels}).`,
        },
        { text: fmtBin(Dd * B), note: 'Conta solo i blocchi raggiunti dai puntatori diretti.' },
        {
          text: fmtBin((Dd + g2.levels * P) * B),
          note: 'Somma P più volte invece di usare le potenze P², P³.',
        },
      ],
      [fmtBin(max * 2), fmtBin(max / 2), fmtBin(max * 4)],
      r,
    );
    return {
      difficulty: d,
      stem: `Un inode usa ${describeGeom(g2)}. Qual è la dimensione massima di un file? Usa unità binarie e arrotonda a 2 decimali se serve.`,
      ...o,
      explanation: `P = ${B} / ${g2.ptrSize} = ${P} puntatori per blocco. Blocchi indirizzabili = ${Dd} + ${Array.from({ length: g2.levels }, (_, i) => `${P}${i ? `^${i + 1}` : ''}`).join(' + ')} = ${maxBlocks(g2)}. Dimensione = ${maxBlocks(g2)} × ${B} byte = ${ans}.`,
      sourceRef: 'Lez. 4.5',
    };
  }

  if (kind === 'level' || kind === 'access') {
    const g3: InodeGeom = { ...g, levels: 3 };
    // livello bersaglio con probabilità spostata sui livelli bassi per d=2
    const lvl = r.pick(d === 2 ? [0, 1, 1, 2, 2] : [0, 1, 2, 3, 3]);
    const lo = lvl === 0 ? 0 : g3.direct + (lvl >= 2 ? P : 0) + (lvl >= 3 ? P * P : 0);
    const span = lvl === 0 ? g3.direct : P ** lvl;
    const blk = lo + r.int(0, Math.min(span - 1, 5_000_000));
    const kib = blk * (B / KiB) + r.int(0, B / KiB - 1);
    const byte = kib * KiB;
    const level = levelOfBlock(g3, Math.floor(byte / B))!;
    const geomTxt = describeGeom(g3);
    if (kind === 'level') {
      // errore tipico: confronta con P^l senza D né i livelli già coperti
      let wrong = 0;
      while (wrong < 3 && Math.floor(byte / B) >= P ** (wrong + 1)) wrong++;
      const wrongLevel = Math.floor(byte / B) < g3.direct ? 0 : wrong + 1 > 3 ? 3 : wrong + 1;
      const cands: Cand[] = [
        {
          text: LEVEL_NAMES[wrongLevel]!,
          note: 'Confronta il blocco con P^l senza sottrarre i blocchi già coperti da diretti e livelli precedenti.',
        },
        {
          text: LEVEL_NAMES[Math.min(3, level + 1)]!,
          note: 'Passa al livello successivo: i confini sono D, D+P, D+P+P².',
        },
        {
          text: LEVEL_NAMES[Math.max(0, level - 1)]!,
          note: 'Si ferma al livello precedente: il blocco è oltre il suo intervallo.',
        },
      ];
      return {
        difficulty: d,
        stem: `Un inode usa ${geomTxt}. Quale livello di puntatori serve il byte all'offset ${kib} KiB del file (primo byte del KiB)? I blocchi sono numerati da 0.`,
        ...withNotes(LEVEL_NAMES[level]!, cands, [...LEVEL_NAMES, BEYOND_MAX], r),
        explanation: `Blocco logico = ⌊${kib} KiB / ${B / KiB} KiB⌋ = ${Math.floor(byte / B)}. Diretti: 0–${g3.direct - 1}; singolo: ${g3.direct}–${g3.direct + P - 1}; doppio fino a ${g3.direct + P + P * P - 1}; oltre è il triplo. Livello: ${LEVEL_NAMES[level]}.`,
        sourceRef: 'Lez. 4.5',
      };
    }
    const blockIdx = Math.floor(byte / B);
    const acc = accessesForBlock(g3, blockIdx);
    const o = intOptions(
      acc,
      [
        { v: level + 2, note: "Conta anche la lettura dell'inode, che invece è già in memoria." },
        { v: level, note: 'Conta solo i blocchi di puntatori e dimentica il blocco di dati.' },
        {
          v: 1,
          note: 'Ignora i blocchi di indirezione: serve un accesso per ogni livello più il blocco di dati.',
        },
        { v: 4, note: 'Conta sempre il massimo (triplo) senza guardare il livello reale.' },
      ],
      r,
    );
    return {
      difficulty: d,
      stem: `Un inode usa ${geomTxt}. L'inode del file è già in memoria. Quanti accessi a blocchi del disco servono per leggere il byte all'offset ${kib} KiB (primo byte del KiB), contando i blocchi di puntatori e il blocco di dati? Nessun blocco è in cache.`,
      ...o,
      explanation: `Blocco logico ${blockIdx}: ${LEVEL_NAMES[level]} → ${level} blocchi di puntatori + 1 blocco di dati = ${acc}.`,
      sourceRef: 'Lez. 4.5',
    };
  }

  // pos: posizione dell'inode n
  const inodeSize = r.pick([128, 256, 512]);
  const bs = r.pick([1, 2, 4]) * KiB;
  const start = r.int(2, 6);
  const n = r.int(20, 700);
  const loc = inodeLocation(n, start, inodeSize, bs);
  const withSector = d === 3;
  const show = (l: { block: number; offset: number; sector: number }) =>
    `blocco ${l.block}, offset ${l.offset} byte${withSector ? `, settore ${l.sector}` : ''}`;
  const tooEarly = inodeLocation(n - 1, start, inodeSize, bs);
  const noStart = inodeLocation(n, 0, inodeSize, bs);
  const bySector = inodeLocation(n, start, inodeSize, bs);
  const cands: Cand[] = [
    {
      text: show(tooEarly),
      note: 'Usa n−1 (numerazione da 1), ma qui gli inode sono numerati da 0.',
    },
    {
      text: show(noStart),
      note: 'Dimentica di sommare il blocco iniziale della tabella degli inode.',
    },
    {
      text: show({
        block: start + Math.floor((n * inodeSize) / 512),
        offset: loc.offset,
        sector: loc.sector,
      }),
      note: 'Divide per la dimensione del settore (512 B) invece che del blocco.',
    },
    {
      text: show({ ...bySector, offset: (n % Math.floor(bs / inodeSize)) * 8 }),
      note: "Calcola l'offset senza moltiplicare per la dimensione dell'inode.",
    },
    {
      text: show({ ...loc, block: loc.block + 1 }),
      note: 'Arrotonda per eccesso il blocco: serve la divisione intera per difetto.',
    },
  ];
  const fb = [loc.block - 1, loc.block + 2, loc.block - 2].map((b) =>
    show({ ...loc, block: b, sector: b * (bs / 512) + Math.floor(loc.offset / 512) }),
  );
  return {
    difficulty: d,
    stem: `Un file system ha blocchi da ${bs / KiB} KiB e settori da 512 byte; la tabella degli inode inizia al blocco ${start} e ogni inode occupa ${inodeSize} byte. Blocchi, settori e inode sono numerati da 0 (il blocco b inizia al settore b · ${bs / 512}). Dove si trova l'inode ${n}${withSector ? ' (settore che contiene il suo primo byte)' : ''}?`,
    ...withNotes(show(loc), cands, fb, r),
    explanation: `Byte nella tabella = ${n} × ${inodeSize} = ${n * inodeSize}. Blocco = ${start} + ⌊${n * inodeSize} / ${bs}⌋ = ${loc.block}; offset = ${n * inodeSize} mod ${bs} = ${loc.offset}${withSector ? `; settore = ${loc.block} × ${bs / 512} + ⌊${loc.offset} / 512⌋ = ${loc.sector}` : ''}.`,
    sourceRef: 'Lez. 4.5',
  };
}

// --- fsi.layout --------------------------------------------------------------------------------

interface LayoutVariant {
  floorTable?: boolean;
  noSuper?: boolean;
  bitsAsBytes?: boolean;
  oneBitmap?: boolean;
}

function calcLayout(p: LayoutParams, v: LayoutVariant = {}) {
  const ipb = Math.floor(p.blockSize / p.inodeSize);
  const T = v.floorTable ? Math.floor(p.inodes / ipb) : Math.ceil(p.inodes / ipb);
  const bits = v.bitsAsBytes ? p.blockSize : p.blockSize * 8;
  const sup = v.noSuper ? 0 : 1;
  const ib = v.oneBitmap ? 1 : Math.ceil(p.inodes / bits);
  let db = 1;
  if (!v.oneBitmap)
    for (; db < p.totalBlocks; db++)
      if (Math.ceil((p.totalBlocks - sup - ib - db - T) / bits) <= db) break;
  const dataStart = sup + ib + db + T;
  const dataBlocks = p.totalBlocks - dataStart;
  return { T, db, dataStart, dataBlocks, files: Math.min(p.inodes, dataBlocks) };
}

type LayoutMetric = 'T' | 'db' | 'dataStart' | 'dataBlocks' | 'files';

function genLayout(r: Rng, d: Difficulty): QuestionData {
  let p: LayoutParams;
  let metrics: LayoutMetric[];
  if (d === 1) {
    const inodes = 16 * r.int(2, 8);
    p = { totalBlocks: r.pick([64, 128]), blockSize: 4096, inodes, inodeSize: 256 };
    metrics = ['T', 'dataStart', 'dataBlocks'];
  } else if (d === 2) {
    const blockSize = r.pick([1024, 2048, 4096]);
    const inodeSize = r.pick([128, 256]);
    const ipb = blockSize / inodeSize;
    p = {
      totalBlocks: r.pick([4096, 8192, 16384]),
      blockSize,
      inodes: ipb * r.int(8, 40),
      inodeSize,
    };
    metrics = ['T', 'dataStart', 'dataBlocks', 'files', 'db'];
  } else {
    const blockSize = r.pick([1024, 2048]);
    const inodeSize = r.pick([128, 256]);
    p = {
      totalBlocks: r.int(9000, 70000),
      blockSize,
      inodes: r.int(300, 4000),
      inodeSize,
    };
    metrics = ['db', 'dataStart', 'dataBlocks', 'files', 'T'];
  }
  const metric = r.pick(metrics);
  const l = computeLayout(p);
  const real = {
    T: l.inodeTableBlocks,
    db: l.dataBitmapBlocks,
    dataStart: l.dataStart,
    dataBlocks: l.dataBlocks,
    files: maxFiles(p),
  };
  const answer = real[metric];
  const variants: [LayoutVariant, string][] = [
    [
      { floorTable: true },
      "Arrotonda per difetto il numero di blocchi: serve l'arrotondamento per eccesso (un blocco parziale va comunque allocato).",
    ],
    [{ noSuper: true }, 'Dimentica il superblock, che occupa il blocco 0.'],
    [
      { bitsAsBytes: true },
      'Tratta le bitmap come se avessero un byte per elemento invece di un bit.',
    ],
    [
      { oneBitmap: true },
      'Assume un solo blocco per ogni bitmap, senza verificare che bastino i bit.',
    ],
  ];
  const cands = variants.map(([v, note]) => ({
    v: calcLayout(p, v)[metric === 'T' ? 'T' : metric],
    note,
  }));
  if (metric === 'dataStart')
    cands.push({
      v: 1 + l.inodeTableBlocks,
      note: 'Dimentica le due bitmap, che precedono la tabella degli inode.',
    });
  if (metric === 'dataBlocks')
    cands.push({
      v: p.totalBlocks - l.inodeTableBlocks,
      note: 'Sottrae solo la tabella degli inode, non superblock e bitmap.',
    });
  if (metric === 'files')
    cands.push({
      v: l.dataBlocks,
      note: 'Conta i blocchi dati, ma servono anche gli inode: vale il minimo tra i due.',
    });
  if (metric === 'T')
    cands.push({
      v: Math.ceil(p.inodes / (p.blockSize / p.inodeSize)) + 1,
      note: 'Aggiunge un blocco inesistente alla tabella.',
    });
  const o = intOptions(answer, cands, r);
  const what: Record<LayoutMetric, string> = {
    T: 'Quanti blocchi occupa la tabella degli inode?',
    db: 'Quanti blocchi occupa la data bitmap?',
    dataStart: 'Qual è il numero del primo blocco della data region?',
    dataBlocks: 'Quanti blocchi ha la data region?',
    files:
      'Qual è il numero massimo di file non vuoti (ognuno con un inode e almeno un blocco dati)?',
  };
  const stem = `Un disco ha ${p.totalBlocks} blocchi da ${p.blockSize} byte (numerati da 0). Il file system usa il layout: superblock (1 blocco), inode bitmap, data bitmap, tabella degli inode, data region. Ci sono ${p.inodes} inode da ${p.inodeSize} byte; ogni bitmap ha 1 bit per elemento (inode, oppure blocco della data region) ed è arrotondata per eccesso a blocchi interi. ${what[metric]}`;
  return {
    difficulty: d,
    stem,
    ...o,
    explanation: `Inode per blocco = ${p.blockSize} / ${p.inodeSize} = ${l.inodesPerBlock}; tabella = ⌈${p.inodes} / ${l.inodesPerBlock}⌉ = ${l.inodeTableBlocks} blocchi. Inode bitmap = ⌈${p.inodes} / ${p.blockSize * 8}⌉ = ${l.inodeBitmapBlocks} blocco/i. Data bitmap = ${l.dataBitmapBlocks} blocco/i (copre ${l.dataBlocks} blocchi dati, ${p.blockSize * 8} bit per blocco). Regioni: superblock 0, inode bitmap da ${l.inodeBitmapStart}, data bitmap da ${l.dataBitmapStart}, tabella da ${l.inodeTableStart}, dati da ${l.dataStart}. Risposta: ${answer}.`,
    sourceRef: 'Lez. 4.5',
  };
}

// --- fsi2.io -----------------------------------------------------------------------------------

const DIR_POOL = ['home', 'dati', 'progetti', 'tmp', 'doc', 'src', 'var'];
const IO_FILES = ['nota.txt', 'rapporto.txt', 'tesi.pdf', 'bilancio.csv'];

const IO_RULES = [
  'Si contano i blocchi trasferiti: ogni lettura o scrittura di un blocco vale 1.',
  'Dentro una stessa chiamata un blocco è letto al più una volta e resta in memoria fino alla fine della chiamata; i blocchi modificati sono scritti una sola volta alla fine.',
  "Una chiamata parte dall'inode della radice (numero 2, noto dal superblock); l'inode di un file aperto resta in memoria fino alla `close`.",
  "Tra una chiamata e l'altra la cache è vuota, salvo diversa indicazione; non si aggiorna l'atime.",
]
  .map((s) => `- ${s}`)
  .join('\n');

interface IoScenario {
  g: IoGeom;
  dirs: IoDir[];
  names: string[];
  fileInode: number;
  newInode: number;
  file: string;
}

function ioScenario(r: Rng, depth: number): IoScenario {
  const ipb = r.pick([8, 16]);
  const g: IoGeom = { tableStart: 3, inodesPerBlock: ipb, inodeBitmap: 1, dataBitmap: 2 };
  const used = new Set<number>([2]);
  const pickIno = () => {
    for (;;) {
      const v = r.int(3, ipb * 4 - 1);
      if (!used.has(v)) {
        used.add(v);
        return v;
      }
    }
  };
  const names = r.shuffle(DIR_POOL).slice(0, depth - 1);
  const dirs: IoDir[] = [{ inode: 2, data: 40 }];
  for (let i = 1; i < depth; i++) dirs.push({ inode: pickIno(), data: 40 + i });
  return { g, dirs, names, fileInode: pickIno(), newInode: pickIno(), file: r.pick(IO_FILES) };
}

function pathOf(sc: IoScenario): string {
  return `/${[...sc.names, sc.file].join('/')}`;
}

function pathTable(sc: IoScenario, full: boolean): string {
  const comps = ['/', ...sc.names];
  const rows = sc.dirs.map((dir, i) => {
    const base = [comps[i]!, dir.inode];
    return full
      ? [...base, sc.g.tableStart + Math.floor(dir.inode / sc.g.inodesPerBlock), dir.data]
      : [...base, dir.data];
  });
  return mdTable(
    full
      ? ['Directory', 'Inode', "Blocco dell'inode", 'Blocco dati']
      : ['Directory', 'Inode', 'Blocco dati'],
    rows,
  );
}

function geomText(sc: IoScenario): string {
  return `La tabella degli inode inizia al blocco ${sc.g.tableStart} e ogni blocco contiene ${sc.g.inodesPerBlock} inode, numerati da 0 (l'inode n sta nel blocco ${sc.g.tableStart} + ⌊n / ${sc.g.inodesPerBlock}⌋). Inode bitmap nel blocco ${sc.g.inodeBitmap}, data bitmap nel blocco ${sc.g.dataBitmap} (un blocco ciascuna).`;
}

const PTR_GEOM: InodeGeom = { blockSize: 4096, ptrSize: 4, direct: 12, levels: 2 };

type IoKind = 'open' | 'openread' | 'warm' | 'create' | 'createwrite' | 'journal' | 'wkinds';

function genIo(r: Rng, d: Difficulty): QuestionData {
  const kinds: IoKind[][] = [
    ['open', 'openread', 'wkinds'],
    ['open', 'openread', 'warm', 'create', 'wkinds'],
    ['warm', 'create', 'createwrite', 'journal', 'openread'],
  ];
  const kind = r.pick(kinds[d - 1]!);
  const depth = d === 1 ? 2 : d === 2 ? 3 : 4;
  const sc = ioScenario(r, depth);
  const { g, dirs } = sc;
  const path = pathOf(sc);
  const dirTxt = pathTable(sc, d === 1);
  const head = `Si applicano queste ipotesi:\n${IO_RULES}\n\n${geomText(sc)}\n\n${dirTxt}`;
  const cold = ioOpen(g, dirs, sc.fileInode);
  const noDedupe = 2 * dirs.length + 1;
  const src = 'Lez. 4.5b';

  if (kind === 'open') {
    const ans = cold.length;
    return {
      difficulty: d,
      stem: `${head}\n\nIl file \`${path}\` ha inode ${sc.fileInode}. Quanti blocchi legge \`open("${path}", O_RDONLY)\`?`,
      ...intOptions(
        ans,
        [
          {
            v: noDedupe,
            note: 'Conta 2 letture per directory più 1, senza accorgersi che inode nello stesso blocco si leggono una volta sola.',
          },
          {
            v: dirs.length + 1,
            note: 'Legge solo gli inode e dimentica i blocchi dati delle directory, che contengono i nomi.',
          },
          {
            v: noDedupe - 1,
            note: "Dimentica l'inode del file (o un blocco condiviso): il conteggio è 2d + 1 al massimo, meno i blocchi condivisi.",
          },
          { v: ans + 1, note: 'Conta anche una lettura di dati del file: open non legge dati.' },
        ],
        r,
      ),
      explanation: `Blocchi letti in ordine (senza ripetizioni): ${cold.join(', ')} → ${ans}. Per ogni directory servono inode e blocco dati; si finisce con l'inode del file.`,
      sourceRef: src,
    };
  }

  if (kind === 'openread') {
    const maxB = d === 1 ? PTR_GEOM.direct - 1 : d === 2 ? 12 + 1024 + 20 : 12 + 1024 + 4000;
    const first = d === 1 ? r.int(0, maxB) : r.int(PTR_GEOM.direct - 3, maxB);
    const k = d === 1 ? 1 : r.int(1, 4);
    const rb = readBlocksCount(PTR_GEOM, first, k);
    const ans = cold.length + rb;
    const perBlock =
      cold.length +
      Array.from({ length: k }, (_, i) => accessesForBlock(PTR_GEOM, first + i)).reduce(
        (a, b) => a + b,
        0,
      );
    return {
      difficulty: d,
      stem: `${head}\n\nL'inode del file \`${path}\` è l'inode ${sc.fileInode}; ha ${PTR_GEOM.direct} puntatori diretti, un indiretto singolo e un indiretto doppio (blocchi da 4 KiB, puntatori da 4 byte: 1024 per blocco). Il programma esegue \`open("${path}", O_RDONLY)\` e poi una sola \`read\` di ${k} ${k === 1 ? 'blocco' : 'blocchi'} a partire dal blocco logico ${first} del file (numerati da 0). Quanti blocchi vengono letti in totale (open + read)?`,
      ...intOptions(
        ans,
        [
          {
            v: cold.length + k,
            note: 'Dimentica i blocchi di puntatori: oltre i diretti servono i blocchi di indirezione.',
          },
          {
            v: perBlock,
            note: 'Rilegge i blocchi di puntatori per ogni blocco dati, mentre dentro una chiamata restano in memoria.',
          },
          {
            v: noDedupe + rb,
            note: "Non sfrutta la condivisione dei blocchi degli inode nell'open.",
          },
          { v: ans - 1, note: 'Manca un blocco (dati o puntatori) nel conteggio.' },
        ],
        r,
      ),
      explanation: `open: ${cold.length} letture (${cold.join(', ')}). read: ${k} ${k === 1 ? 'blocco dati' : 'blocchi dati'} + ${rb - k} blocchi di puntatori distinti (inode già in memoria) = ${rb}. Totale ${cold.length} + ${rb} = ${ans}.`,
      sourceRef: src,
    };
  }

  if (kind === 'warm') {
    const m = r.int(1, dirs.length - 1);
    const cachedDirs = dirs.slice(0, m);
    const warm = new Set(lookupBlocks(g, cachedDirs));
    const reads = ioOpen(g, dirs, sc.fileInode, warm);
    const ans = reads.length;
    const cachedNames = ['/', ...sc.names]
      .slice(0, m)
      .map((s) => `\`${s}\``)
      .join(', ');
    return {
      difficulty: d,
      stem: `${head}\n\nIl file \`${path}\` ha inode ${sc.fileInode}. In cache ci sono già l'inode e il blocco dati delle directory ${cachedNames} (e nient'altro). Quanti blocchi deve leggere dal disco \`open("${path}", O_RDONLY)\`?`,
      ...intOptions(
        ans,
        [
          {
            v: cold.length,
            note: 'È il conteggio a freddo: ignora che alcuni blocchi sono già in cache.',
          },
          {
            v: cold.length - 2 * m,
            note: `Hai tolto 2 letture per ogni directory in cache (${2 * m}), ma alcuni inode del percorso stanno in blocchi già in cache o già letti: il risparmio reale è diverso.`,
          },
          {
            v: 1,
            note: 'Assume in cache anche le directory successive: solo quelle indicate sono in cache.',
          },
          { v: noDedupe - 2 * m, note: 'Non considera la condivisione di blocchi tra inode.' },
        ],
        r,
      ),
      explanation: `A freddo: ${cold.join(', ')} (${cold.length}). Restano da leggere: ${reads.join(', ') || 'nessuno'} → ${ans}.`,
      sourceRef: src,
    };
  }

  if (kind === 'create' || kind === 'createwrite' || kind === 'journal') {
    const parents = dirs;
    const c = ioCreate(g, parents, sc.newInode);
    const R = c.reads.length;
    const W = c.writes.length;
    const noMerge = 4;
    const newTxt = `Il file \`${path}\` non esiste; la inode bitmap assegna il nuovo inode ${sc.newInode}. La directory padre è \`${['/', ...sc.names][sc.names.length]!}\` (inode ${parents[parents.length - 1]!.inode}); \`creat\` aggiorna inode bitmap, nuovo inode, blocco dati e inode della directory padre.`;
    if (kind === 'create') {
      const metric = r.pick(['reads', 'writes', 'total'] as const);
      const val = { reads: R, writes: W, total: R + W }[metric];
      const label = { reads: 'letti', writes: 'scritti', total: 'letti o scritti in totale' }[
        metric
      ];
      const cands =
        metric === 'reads'
          ? [
              {
                v: R - 1,
                note: 'Dimentica la lettura della inode bitmap (serve per trovare un inode libero).',
              },
              {
                v: 2 * parents.length + 2,
                note: 'Non sfrutta la condivisione di blocchi tra inode.',
              },
              {
                v: R + 1,
                note: 'Conta una lettura in più: un blocco già letto nella chiamata non si rilegge.',
              },
            ]
          : metric === 'writes'
            ? [
                {
                  v: noMerge,
                  note: 'Conta 4 scritture senza notare che due blocchi modificati coincidono (si scrive una volta sola).',
                },
                {
                  v: W - 1,
                  note: "Dimentica un blocco modificato (di solito l'inode della directory padre).",
                },
                {
                  v: W + 1,
                  note: 'Aggiunge una scrittura non necessaria (non si scrivono dati: il file è vuoto).',
                },
              ]
            : [
                {
                  v: R + noMerge,
                  note: 'Usa 4 scritture senza fondere i blocchi modificati identici.',
                },
                { v: R - 1 + W, note: 'Dimentica la lettura della inode bitmap.' },
                {
                  v: 2 * parents.length + 2 + W,
                  note: 'Non sfrutta la condivisione di blocchi tra inode nelle letture.',
                },
              ];
      return {
        difficulty: d,
        stem: `${head}\n\n${newTxt} Quanti blocchi sono ${label} da \`creat("${path}", 0644)\`?`,
        ...intOptions(val, cands, r),
        explanation: `Letture (${R}): ${c.reads.join(', ')}. Scritture (${W}): ${c.writes.join(', ')}. Totale ${R + W}.`,
        sourceRef: src,
      };
    }
    const k = r.int(1, 4);
    const w = ioWrite('append', k);
    if (kind === 'createwrite') {
      const total = R + W + w.reads + w.writes;
      return {
        difficulty: d,
        stem: `${head}\n\n${newTxt} Dopo la \`creat\` il programma esegue \`write(fd, buf, ${k * 4096})\` (${k} ${k === 1 ? 'blocco intero' : 'blocchi interi'} da 4 KiB in coda, puntatori diretti sufficienti, bitmap dei dati in un solo blocco). Quanti blocchi vengono letti o scritti in totale dalle due chiamate, senza journal?`,
        ...intOptions(
          total,
          [
            {
              v: R + noMerge + w.reads + w.writes,
              note: 'Non fonde i blocchi modificati coincidenti nella creat.',
            },
            {
              v: R + W + k + 1,
              note: 'Nella write conta solo i dati e un aggiornamento: mancano la lettura e la scrittura della data bitmap.',
            },
            {
              v: R + W + w.reads + k + 1,
              note: 'Nella write dimentica la scrittura della data bitmap.',
            },
            { v: total - 1, note: 'Manca un blocco nel conteggio.' },
          ],
          r,
        ),
        explanation: `creat: ${R} letture + ${W} scritture = ${R + W}. write di ${k} blocchi (inode già in memoria): data bitmap letta (1) e scritta (1), ${k} ${k === 1 ? 'blocco dati' : 'blocchi dati'}, inode scritto (1) → ${w.reads} lettura + ${w.writes} scritture = ${w.reads + w.writes}. Totale ${total}.`,
        sourceRef: src,
      };
    }
    // journal
    const mode = r.pick(['metadata', 'data'] as const);
    const wc = journalWrites(W, 0, mode);
    const ww = journalWrites(2, k, mode);
    const total = wc + ww;
    const other = mode === 'data' ? 'metadata' : 'data';
    const modeTxt =
      mode === 'metadata'
        ? 'journaling dei soli metadati (i blocchi dati sono scritti una volta, fuori dal journal)'
        : 'data journaling (anche i blocchi dati passano dal journal)';
    return {
      difficulty: d,
      stem: `${head}\n\n${newTxt} Dopo la \`creat\` il programma esegue \`write(fd, buf, ${k * 4096})\` (${k} ${k === 1 ? 'blocco' : 'blocchi'} in coda). Con ${modeTxt}, ogni chiamata è una transazione: TxB + blocchi nel journal, poi TxE, poi checkpoint dei blocchi nelle posizioni finali. Quante scritture di blocco avvengono in totale nelle due chiamate (journal e checkpoint compresi)?`,
      ...intOptions(
        total,
        [
          {
            v: journalWrites(W, 0, other) + journalWrites(2, k, other),
            note: "Applica l'altra modalità di journaling: cambia quali blocchi passano dal journal.",
          },
          {
            v: W + 2 + 2 + 2 + k,
            note: 'Dimentica il checkpoint: i blocchi vanno scritti anche nella posizione finale.',
          },
          {
            v: 2 * W + 2 * 2 + k,
            note: 'Dimentica TxB e TxE (1 scrittura ciascuno per transazione).',
          },
          { v: W + 2 + k, note: 'Conta le scritture senza journal.' },
        ],
        r,
      ),
      explanation: `creat: ${W} blocchi modificati → TxB + ${W} + TxE + ${W} di checkpoint = ${wc}. write: 2 blocchi di metadati (data bitmap, inode)${mode === 'data' ? ` e ${k} di dati nel journal` : ` + ${k} di dati scritti fuori dal journal`} → ${ww}. Totale ${total}.`,
      sourceRef: src,
    };
  }

  // wkinds (tabella delle scritture): totale di I/O di una write su file aperto
  const k = r.int(1, 3);
  const kindsW: { kind: 'append' | 'overwrite' | 'partial'; txt: string; n: number }[] = [
    {
      kind: 'append',
      txt: `aggiunge in coda ${k} ${k === 1 ? 'blocco intero' : 'blocchi interi'} (puntatori diretti sufficienti)`,
      n: k,
    },
    {
      kind: 'overwrite',
      txt: `sovrascrive ${k} ${k === 1 ? 'blocco intero già allocato' : 'blocchi interi già allocati'}`,
      n: k,
    },
    {
      kind: 'partial',
      txt: 'sovrascrive una parte di un blocco già allocato (il resto del blocco va preservato)',
      n: 1,
    },
  ];
  const pick = r.pick(kindsW);
  const cnt = (x: (typeof kindsW)[number]) => {
    const w = ioWrite(x.kind, x.n);
    return w.reads + w.writes;
  };
  const ans = cnt(pick);
  const cands = kindsW
    .filter((x) => x !== pick)
    .map((x) => ({
      v: cnt(x),
      note: `Conteggio di un altro tipo di write (${x.kind === 'append' ? 'append' : x.kind === 'overwrite' ? 'sovrascrittura di blocchi interi' : 'scrittura parziale'}): qui cambiano i blocchi di metadati e la lettura.`,
    }));
  const w = ioWrite(pick.kind, pick.n);
  cands.push({
    v: pick.n,
    note: 'Conta solo i blocchi dati, senza i blocchi di metadati (inode, data bitmap) né la lettura.',
  });
  return {
    difficulty: d,
    stem: `Valgono queste ipotesi:\n${IO_RULES}\n\nUn file è già aperto (inode in memoria; l'aggiornamento dei tempi nell'inode conta come scrittura dell'inode). Una singola \`write\` ${pick.txt}. Quanti blocchi sono letti o scritti in totale dalla chiamata? La data bitmap sta in un solo blocco.`,
    ...intOptions(ans, cands, r),
    explanation: `${w.reads} letture + ${w.writes} scritture = ${ans}. ${pick.kind === 'append' ? "Append: legge e scrive la data bitmap, scrive i blocchi dati e l'inode." : pick.kind === 'overwrite' ? "Sovrascrittura: nessuna allocazione; si scrivono i dati e l'inode (tempi)." : 'Scrittura parziale: prima si legge il blocco vecchio, poi si scrivono dato e inode.'}`,
    sourceRef: src,
  };
}

export const GENERATORS: Record<string, Generator> = {
  'fs.fd': genFd,
  'fsi.inode': genInode,
  'fsi.layout': genLayout,
  'fsi2.io': genIo,
};
