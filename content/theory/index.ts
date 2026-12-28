// Registro delle schede di teoria (una per lezione), delle guide «da zero» (una per famiglia di
// generatori) e del formulario. I Markdown si caricano in modo lazy (un chunk per documento).
// Formato e convenzioni: docs/CONTENUTI.md §5.

import { LESSONS, type AreaId } from '../topics';

type RawLoader = () => Promise<string>;

const RAW = import.meta.glob<string>('./*.md', { query: '?raw', import: 'default' });

/** Id della scheda di una lezione: '2.2' → '2-2', '4.5b' → '4-5b'. */
export const schedaId = (lesson: string): string => lesson.replace('.', '-');

export interface SchedaMeta {
  id: string;
  lesson: string;
  title: string;
  area: AreaId;
}

export const SCHEDE: SchedaMeta[] = LESSONS.filter((l) => l.available).map((l) => ({
  id: schedaId(l.id),
  lesson: l.id,
  title: l.title,
  area: l.area,
}));

export interface GuideMeta {
  id: string;
  title: string;
  area: AreaId;
  /** Tipologie generate coperte: ogni tipologia ha una sezione con ancora `kind` con '-' al posto di '.'. */
  kinds: string[];
}

export const GUIDES: GuideMeta[] = [
  {
    id: 'fondamenti',
    title: 'CPU, cache, indirizzi e puntatori',
    area: 'fondamenti',
    kinds: ['arch.cpu', 'arch.indirizzi', 'arch.cache', 'c.puntatori'],
  },
  { id: 'fork', title: 'Contare i processi con fork()', area: 'cpu', kinds: ['proc.fork'] },
  {
    id: 'scheduling',
    title: 'Scheduling: FCFS, SJF, SRTF, RR e I/O',
    area: 'cpu',
    kinds: ['sched.fcfs', 'sched.sjf', 'sched.srtf', 'sched.rr', 'sched.io'],
  },
  {
    id: 'sched-avanzato',
    title: 'MLFQ, decadimento, Lottery, Stride e CFS',
    area: 'cpu',
    kinds: ['sched2.mlfq', 'sched2.decay', 'sched2.lottery', 'sched2.stride', 'sched2.cfs'],
  },
  {
    id: 'allocazione',
    title: 'Rilocazione, allocazione contigua e segmentazione',
    area: 'memoria',
    kinds: ['mem.rilocazione', 'mem.alloc', 'seg.traduzione'],
  },
  {
    id: 'paging',
    title: 'Paginazione: indirizzi e dimensioni',
    area: 'memoria',
    kinds: ['pag.indirizzo', 'pag.dimensioni'],
  },
  {
    id: 'tlb',
    title: 'TLB, EMAT, multilivello e page fault',
    area: 'memoria',
    kinds: ['tlb.emat', 'tlb.multilivello', 'tlb.array', 'tlb.copertura', 'vm.eat'],
  },
  {
    id: 'rimpiazzo',
    title: 'Rimpiazzo delle pagine',
    area: 'memoria',
    kinds: ['vm.rimpiazzo'],
  },
  {
    id: 'concorrenza',
    title: 'Interleaving, ticket lock e semafori',
    area: 'concorrenza',
    kinds: ['thr.interleaving', 'lock.ticket', 'sem.trace', 'sem.valore'],
  },
  {
    id: 'deadlock',
    title: 'Banchiere e rilevamento del deadlock',
    area: 'concorrenza',
    kinds: ['dl.banchiere', 'dl.rilevamento'],
  },
  {
    id: 'disco',
    title: 'I/O, disco e SSD',
    area: 'persistenza',
    kinds: ['io.costi', 'disk.tempo', 'disk.scheduling', 'ssd.calcoli'],
  },
  {
    id: 'fs',
    title: 'File system: descrittori, inode, layout e I/O',
    area: 'persistenza',
    kinds: ['fs.fd', 'fsi.inode', 'fsi.layout', 'fsi.limiti', 'fsi2.io'],
  },
];

/** Id del documento Markdown di una guida. */
export const guideDocId = (guide: string): string => `guida.${guide}`;
export const FORMULARIO_DOC = 'formulario';

/** Ancora della sezione di una tipologia nella sua guida: 'sched.rr' → 'sched-rr'. */
export const kindAnchor = (kind: string): string => kind.replace(/\./g, '-');

const GUIDE_OF_KIND = new Map(GUIDES.flatMap((g) => g.kinds.map((k) => [k, g] as const)));

/** Guida (e ancora) di una tipologia generata. */
export function guideOfKind(kind: string): { guide: GuideMeta; anchor: string } | undefined {
  const g = GUIDE_OF_KIND.get(kind);
  return g ? { guide: g, anchor: kindAnchor(kind) } : undefined;
}

/** Teoria di default per i quesiti generati (`scheda#ancora`). */
export const KIND_THEORY: Readonly<Record<string, string>> = {
  'arch.cache': '1-1#tempo-medio-accesso',
  'arch.cpu': '1-1#cpi',
  'arch.indirizzi': '1-1#bus-indirizzi',
  'c.puntatori': '1-3#aritmetica-puntatori',
  'proc.fork': '2-1#fork-conteggio',
  'sched.fcfs': '2-2#fifo',
  'sched.sjf': '2-2#sjf',
  'sched.srtf': '2-2#srtf',
  'sched.rr': '2-2#rr',
  'sched.io': '2-2#io',
  'sched2.mlfq': '2-3#mlfq-regole',
  'sched2.decay': '2-3#decay',
  'sched2.lottery': '2-3#lottery',
  'sched2.stride': '2-3#stride',
  'sched2.cfs': '2-3#cfs-slice',
  'mem.rilocazione': '2-4#base-bounds',
  'mem.alloc': '2-4#allocazione-fit',
  'seg.traduzione': '2-5#seg-traduzione',
  'pag.indirizzo': '2-5#indirizzo-paginato',
  'pag.dimensioni': '2-5#dimensione-page-table',
  'tlb.emat': '2-6#emat',
  'tlb.multilivello': '2-6#multilivello-livelli',
  'tlb.array': '2-6#tlb-localita',
  'tlb.copertura': '2-6#tlb-coverage',
  'vm.rimpiazzo': '2-7#politiche-rimpiazzo',
  'vm.eat': '2-7#eat',
  'thr.interleaving': '3-1#interleaving',
  'lock.ticket': '3-2#ticket-lock',
  'sem.trace': '3-4#invarianti',
  'sem.valore': '3-4#semafori-contatori',
  'dl.banchiere': '3-5#banchiere',
  'dl.rilevamento': '3-5#rilevamento',
  'io.costi': '4-1#polling-vs-interrupt',
  'disk.tempo': '4-2#tempo-di-accesso',
  'disk.scheduling': '4-2#confronto-algoritmi',
  'ssd.calcoli': '4-3#formule-ssd',
  'fs.fd': '4-4#condivisione-offset',
  'fsi.inode': '4-5#formule-inode',
  'fsi.layout': '4-5#formule-layout',
  'fsi.limiti': '4-5#limiti-bit',
  'fsi2.io': '4-5b#conteggio-io',
};

/** Riferimento alla teoria di un quesito: il suo `theoryRef` o il default della tipologia. */
export function theoryRefOf(q: { kind: string; theoryRef?: string }): string | undefined {
  return q.theoryRef ?? KIND_THEORY[q.kind];
}

/** 'scheda#ancora' → { doc, anchor }. */
export function parseRef(ref: string): { doc: string; anchor: string } {
  const i = ref.indexOf('#');
  return i < 0 ? { doc: ref, anchor: '' } : { doc: ref.slice(0, i), anchor: ref.slice(i + 1) };
}

/** Documento a cui punta una rotta `#/teoria/<scheda>/<ancora>` o `#/guide/<guida>/<ancora>`. */
export function docOfRoute(route: 'teoria' | 'guide', id: string): string {
  return route === 'guide' ? guideDocId(id) : id;
}

/** Documento e ancora a cui punta una rotta `#/teoria/…` o `#/guide/<id-o-tipologia>/…`. */
export function targetOfRoute(
  route: 'teoria' | 'guide',
  id: string,
  anchor = '',
): { doc: string; anchor: string } {
  if (route === 'guide' && id.includes('.')) {
    const found = guideOfKind(id);
    if (found) return { doc: guideDocId(found.guide.id), anchor: anchor || found.anchor };
  }
  return { doc: docOfRoute(route, id), anchor };
}

export function hasDoc(doc: string): boolean {
  return Object.prototype.hasOwnProperty.call(RAW, `./${doc}.md`);
}

const cache = new Map<string, Promise<string>>();

/** Testo Markdown di una scheda, guida o del formulario (null se non esiste). */
export function loadDoc(doc: string): Promise<string | null> {
  const loader: RawLoader | undefined = RAW[`./${doc}.md`];
  if (!loader) return Promise.resolve(null);
  let p = cache.get(doc);
  if (!p) {
    p = loader();
    cache.set(doc, p);
    p.catch(() => cache.delete(doc));
  }
  return p;
}

/** Tutti i documenti ricercabili (schede e guide), per l'indice di ricerca. */
export const SEARCHABLE_DOCS: readonly string[] = [
  ...SCHEDE.map((s) => s.id),
  ...GUIDES.map((g) => guideDocId(g.id)),
];
