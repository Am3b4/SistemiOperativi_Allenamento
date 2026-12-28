// Catalogo delle tipologie di quesito (docs/PRD.md §4). Gli ID sono stabili: statistiche, Leitner e
// preferiti li salvano. `teoria` = banca statica (`content/bank/`), `generatore` = `src/generators/`.

import { LESSONS, type AreaId } from './topics';

export type KindId = string;
export type KindMode = 'teoria' | 'generatore';

export interface KindDef {
  id: KindId;
  lesson: string;
  topic: string;
  label: string;
  mode: KindMode;
  /** Area d'esame (composizione della Simulazione, `content/exam.ts`). */
  examArea: AreaId;
}

type Row = [id: KindId, lesson: string, topic: string, mode: 'T' | 'G', label: string];

const ROWS: Row[] = [
  // 1.1
  ['arch.teoria', '1.1', 'fondamenti.architettura', 'T', 'Architettura e gerarchia di memoria'],
  ['arch.cache', '1.1', 'fondamenti.architettura', 'G', 'Tempo medio di accesso con cache'],
  ['arch.cpu', '1.1', 'fondamenti.architettura', 'G', 'CPI, clock e tempo di CPU'],
  ['arch.indirizzi', '1.1', 'fondamenti.architettura', 'G', 'Bit di indirizzo e memoria'],
  // 1.2
  ['intro.teoria', '1.2', 'fondamenti.hw-support', 'T', 'Astrazioni, modalità kernel e syscall'],
  ['intro.eventi', '1.2', 'fondamenti.hw-support', 'T', 'Interrupt, trap ed eccezioni'],
  // 1.3
  ['c.teoria', '1.3', 'fondamenti.c-base', 'T', 'C: tipi, array, stringhe e puntatori'],
  ['c.puntatori', '1.3', 'fondamenti.c-base', 'G', 'Aritmetica dei puntatori'],
  ['c.output', '1.3', 'fondamenti.c-base', 'T', 'Output di snippet C'],
  // 1.4
  ['c2.teoria', '1.4', 'fondamenti.c-memoria', 'T', 'C: stack, heap, compilazione e linking'],
  ['c2.segmenti', '1.4', 'fondamenti.c-memoria', 'T', 'Segmenti di memoria di un programma'],
  // 2.1
  ['proc.teoria', '2.1', 'cpu.processi', 'T', 'Processi, stati e API'],
  ['proc.fork', '2.1', 'cpu.processi', 'G', 'Conteggio di processi con fork()'],
  // 2.2
  ['sched.teoria', '2.2', 'cpu.scheduling-base', 'T', 'Metriche e politiche di scheduling'],
  ['sched.fcfs', '2.2', 'cpu.scheduling-base', 'G', 'Scheduling FCFS'],
  ['sched.sjf', '2.2', 'cpu.scheduling-base', 'G', 'Scheduling SJF'],
  ['sched.srtf', '2.2', 'cpu.scheduling-base', 'G', 'Scheduling SRTF/STCF'],
  ['sched.rr', '2.2', 'cpu.scheduling-base', 'G', 'Scheduling Round Robin'],
  ['sched.io', '2.2', 'cpu.scheduling-base', 'G', 'Scheduling con burst di I/O'],
  // 2.3
  ['sched2.teoria', '2.3', 'cpu.mlfq', 'T', 'MLFQ, proportional share e CFS'],
  ['sched2.mlfq', '2.3', 'cpu.mlfq', 'G', 'MLFQ: code, allotment e boost'],
  ['sched2.decay', '2.3', 'cpu.mlfq', 'G', 'Priorità con decadimento (FreeBSD)'],
  ['sched2.lottery', '2.3', 'cpu.proportional', 'G', 'Lottery scheduling'],
  ['sched2.stride', '2.3', 'cpu.proportional', 'G', 'Stride scheduling'],
  ['sched2.cfs', '2.3', 'cpu.proportional', 'G', 'Linux CFS'],
  // 2.4
  ['mem.teoria', '2.4', 'memoria.rilocazione', 'T', 'Address space, binding e rilocazione'],
  ['mem.rilocazione', '2.4', 'memoria.rilocazione', 'G', 'Traduzione con base/bounds'],
  ['mem.alloc', '2.4', 'memoria.allocazione', 'G', 'Allocazione contigua (fit)'],
  // 2.5
  ['pag.teoria', '2.5', 'memoria.paging', 'T', 'Segmentazione e paginazione'],
  ['seg.traduzione', '2.5', 'memoria.segmentazione', 'G', 'Traduzione con segmentazione'],
  ['pag.indirizzo', '2.5', 'memoria.paging', 'G', 'VPN, offset e indirizzo fisico'],
  ['pag.dimensioni', '2.5', 'memoria.paging', 'G', 'Dimensioni di pagine e page table'],
  // 2.6
  ['tlb.teoria', '2.6', 'memoria.tlb', 'T', 'TLB e page table multilivello'],
  ['tlb.emat', '2.6', 'memoria.tlb', 'G', 'EMAT con TLB'],
  ['tlb.multilivello', '2.6', 'memoria.multilivello', 'G', 'Page table multilivello'],
  ['tlb.array', '2.6', 'memoria.tlb', 'G', 'Hit/miss TLB su un array'],
  ['tlb.copertura', '2.6', 'memoria.tlb', 'G', 'Copertura della TLB'],
  // 2.7
  ['vm.teoria', '2.7', 'memoria.swap', 'T', 'Swap, page fault e rimpiazzo'],
  ['vm.rimpiazzo', '2.7', 'memoria.rimpiazzo', 'G', 'Algoritmi di rimpiazzo delle pagine'],
  ['vm.eat', '2.7', 'memoria.swap', 'G', 'Tempo di accesso con page fault'],
  // 3.1
  ['thr.teoria', '3.1', 'concorrenza.thread', 'T', 'Thread e sezione critica'],
  ['thr.interleaving', '3.1', 'concorrenza.thread', 'G', 'Interleaving su contatore condiviso'],
  // 3.2
  ['lock.teoria', '3.2', 'concorrenza.lock', 'T', 'Lock e primitive atomiche'],
  ['lock.ticket', '3.2', 'concorrenza.lock', 'G', 'Trace di un ticket lock'],
  // 3.3
  ['cv.teoria', '3.3', 'concorrenza.cv', 'T', 'Variabili di condizione'],
  ['cv.bug', '3.3', 'concorrenza.cv', 'T', 'Bug di sincronizzazione'],
  // 3.4
  ['sem.teoria', '3.4', 'concorrenza.semafori', 'T', 'Semafori'],
  ['sem.trace', '3.4', 'concorrenza.semafori', 'G', 'Trace di wait/post'],
  ['sem.valore', '3.4', 'concorrenza.semafori', 'G', 'Semaforo contatore: chi passa, chi aspetta'],
  // 3.5
  ['dl.teoria', '3.5', 'concorrenza.deadlock', 'T', 'Deadlock'],
  ['dl.banchiere', '3.5', 'concorrenza.deadlock', 'G', 'Algoritmo del Banchiere'],
  ['dl.rilevamento', '3.5', 'concorrenza.deadlock', 'G', 'Rilevamento del deadlock'],
  // 4.1
  ['io.teoria', '4.1', 'persistenza.io', 'T', 'Dispositivi di I/O'],
  ['io.costi', '4.1', 'persistenza.io', 'G', 'Polling, interrupt e DMA: costi'],
  // 4.2
  ['disk.teoria', '4.2', 'persistenza.hdd', 'T', 'Hard disk'],
  ['disk.tempo', '4.2', 'persistenza.hdd', 'G', 'Tempo di accesso al disco'],
  ['disk.scheduling', '4.2', 'persistenza.disk-scheduling', 'G', 'Scheduling del disco'],
  // 4.3
  ['ssd.teoria', '4.3', 'persistenza.ssd', 'T', 'SSD e scheduler di I/O'],
  ['ssd.calcoli', '4.3', 'persistenza.ssd', 'G', 'Write amplification ed endurance'],
  // 4.4
  ['fs.teoria', '4.4', 'persistenza.file-api', 'T', 'File, directory e link'],
  ['fs.fd', '4.4', 'persistenza.file-api', 'G', 'Descrittori, offset e link count'],
  // 4.5
  ['fsi.teoria', '4.5', 'persistenza.fs-strutture', 'T', 'Strutture del file system'],
  ['fsi.inode', '4.5', 'persistenza.fs-strutture', 'G', 'Inode e puntatori'],
  ['fsi.layout', '4.5', 'persistenza.fs-strutture', 'G', 'Layout del file system'],
  ['fsi.limiti', '4.5', 'persistenza.fs-strutture', 'G', 'Limiti di volume e file'],
  // 4.5b
  [
    'fsi2.teoria',
    '4.5b',
    'persistenza.fs-operazioni',
    'T',
    'Cache, crash consistency e journaling',
  ],
  ['fsi2.io', '4.5b', 'persistenza.fs-operazioni', 'G', 'Accessi al disco delle operazioni'],
  // 5.1 e 5.2: fuori dalla Simulazione (nessuna quota in `content/exam.ts`)
  ['sec.teoria', '5.1', 'avanzati.sicurezza', 'T', 'Protezione, accessi e autenticazione'],
  ['sec.attacchi', '5.1', 'avanzati.sicurezza', 'T', 'Attacchi e difese'],
  ['mob.teoria', '5.2', 'avanzati.mobile', 'T', 'Android e iOS: architettura'],
  ['mob.app', '5.2', 'avanzati.mobile', 'T', 'App mobili: ciclo di vita, energia e permessi'],
];

function areaOf(lesson: string): AreaId {
  const l = LESSONS.find((x) => x.id === lesson);
  if (!l) throw new Error(`Lezione sconosciuta: ${lesson}`);
  return l.area;
}

export const KINDS: KindDef[] = ROWS.map(([id, lesson, topic, mode, label]) => ({
  id,
  lesson,
  topic,
  label,
  mode: mode === 'T' ? 'teoria' : 'generatore',
  examArea: areaOf(lesson),
}));

const BY_ID = new Map(KINDS.map((k) => [k.id, k]));

export function kindById(id: KindId): KindDef | undefined {
  return BY_ID.get(id);
}

export function kindsOfLesson(lesson: string): KindDef[] {
  return KINDS.filter((k) => k.lesson === lesson);
}
