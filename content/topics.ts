// Tassonomia degli argomenti di Sistemi Operativi (a.a. 2026/27), ricavata dalle lezioni e dai fogli
// di esercizi durante il Bootstrap. Gli ID sono stabili: non rinominarli (statistiche e Leitner li usano).
// Le tipologie di quesito (kind) sono in `content/kinds.ts` (Fase 1, catalogo in docs/PRD.md §4).

export type AreaId = 'fondamenti' | 'cpu' | 'memoria' | 'concorrenza' | 'persistenza' | 'avanzati';

export interface AreaDef {
  id: AreaId;
  label: string;
}

export const AREAS: AreaDef[] = [
  { id: 'fondamenti', label: 'Fondamenti e linguaggio C' },
  { id: 'cpu', label: 'Processi e scheduling' },
  { id: 'memoria', label: 'Virtualizzazione della memoria' },
  { id: 'concorrenza', label: 'Concorrenza' },
  { id: 'persistenza', label: 'Persistenza' },
  { id: 'avanzati', label: 'Argomenti avanzati' },
];

export interface LessonDef {
  /** Numero della lezione come nel corso (es. '2.5'); '4.5b' = Implementazione FS, Parte II. */
  id: string;
  title: string;
  area: AreaId;
  /** false = slide non ancora disponibili (Parte 5). */
  available: boolean;
}

export const LESSONS: LessonDef[] = [
  { id: '1.1', title: 'Architettura del calcolatore', area: 'fondamenti', available: true },
  {
    id: '1.2',
    title: 'Introduzione ai SO e supporto hardware',
    area: 'fondamenti',
    available: true,
  },
  { id: '1.3', title: 'Programmazione in C (I)', area: 'fondamenti', available: true },
  { id: '1.4', title: 'Programmazione in C (II)', area: 'fondamenti', available: true },
  { id: '2.1', title: 'Processi e API', area: 'cpu', available: true },
  { id: '2.2', title: 'Scheduling: politiche di base', area: 'cpu', available: true },
  { id: '2.3', title: 'Scheduling: MLFQ, Lottery/Stride, CFS', area: 'cpu', available: true },
  { id: '2.4', title: 'Spazio di indirizzamento e rilocazione', area: 'memoria', available: true },
  { id: '2.5', title: 'Segmentazione e paginazione', area: 'memoria', available: true },
  { id: '2.6', title: 'TLB e paginazione multilivello', area: 'memoria', available: true },
  { id: '2.7', title: 'Swapping e memoria virtuale', area: 'memoria', available: true },
  { id: '3.1', title: 'Thread e memoria condivisa', area: 'concorrenza', available: true },
  { id: '3.2', title: 'Lock', area: 'concorrenza', available: true },
  { id: '3.3', title: 'Variabili di condizione', area: 'concorrenza', available: true },
  { id: '3.4', title: 'Semafori', area: 'concorrenza', available: true },
  { id: '3.5', title: 'Deadlock', area: 'concorrenza', available: true },
  { id: '4.1', title: 'Dispositivi di I/O', area: 'persistenza', available: true },
  { id: '4.2', title: 'Hard disk e scheduling del disco', area: 'persistenza', available: true },
  { id: '4.3', title: 'SSD e scheduler di I/O di Linux', area: 'persistenza', available: true },
  { id: '4.4', title: 'File e directory', area: 'persistenza', available: true },
  { id: '4.5', title: 'Implementazione del file system (I)', area: 'persistenza', available: true },
  {
    id: '4.5b',
    title: 'Implementazione del file system (II)',
    area: 'persistenza',
    available: true,
  },
  { id: '5.1', title: 'Sicurezza e protezione', area: 'avanzati', available: false },
  {
    id: '5.2',
    title: 'Virtualizzazione: VM, hypervisor e container',
    area: 'avanzati',
    available: false,
  },
  { id: '5.3', title: 'Sistemi distribuiti', area: 'avanzati', available: false },
  { id: '5.4', title: 'SO mobile: architettura', area: 'avanzati', available: false },
  { id: '5.5', title: 'SO mobile: casi di studio', area: 'avanzati', available: false },
];

export interface TopicDef {
  id: string;
  label: string;
  area: AreaId;
  lessons: string[];
}

export const TOPICS: TopicDef[] = [
  // Fondamenti
  {
    id: 'fondamenti.architettura',
    label: 'Architettura, CPU, gerarchia di memoria e cache',
    area: 'fondamenti',
    lessons: ['1.1'],
  },
  {
    id: 'fondamenti.hw-support',
    label: 'Modalità utente/kernel, system call, interrupt e trap',
    area: 'fondamenti',
    lessons: ['1.2'],
  },
  {
    id: 'fondamenti.c-base',
    label: 'C: tipi, array, stringhe e puntatori',
    area: 'fondamenti',
    lessons: ['1.3'],
  },
  {
    id: 'fondamenti.c-memoria',
    label: 'C: stack, heap, bug di memoria, compilazione e linking',
    area: 'fondamenti',
    lessons: ['1.4'],
  },
  // CPU
  {
    id: 'cpu.processi',
    label: 'Processi, stati, PCB e API (fork, exec, wait)',
    area: 'cpu',
    lessons: ['2.1'],
  },
  {
    id: 'cpu.scheduling-base',
    label: 'Scheduling: FCFS, SJF, SRTF, RR e I/O',
    area: 'cpu',
    lessons: ['2.2'],
  },
  { id: 'cpu.mlfq', label: 'MLFQ e decadimento della priorità', area: 'cpu', lessons: ['2.3'] },
  { id: 'cpu.proportional', label: 'Lottery, Stride e Linux CFS', area: 'cpu', lessons: ['2.3'] },
  // Memoria
  {
    id: 'memoria.rilocazione',
    label: 'Address space, binding e base/bounds',
    area: 'memoria',
    lessons: ['2.4'],
  },
  {
    id: 'memoria.allocazione',
    label: 'Allocazione contigua e frammentazione',
    area: 'memoria',
    lessons: ['2.4', '2.5'],
  },
  { id: 'memoria.segmentazione', label: 'Segmentazione', area: 'memoria', lessons: ['2.5'] },
  {
    id: 'memoria.paging',
    label: 'Paginazione: traduzione e dimensioni',
    area: 'memoria',
    lessons: ['2.5'],
  },
  { id: 'memoria.tlb', label: 'TLB e tempo medio di accesso', area: 'memoria', lessons: ['2.6'] },
  {
    id: 'memoria.multilivello',
    label: 'Page table multilivello',
    area: 'memoria',
    lessons: ['2.6'],
  },
  {
    id: 'memoria.swap',
    label: 'Swap e gestione dei page fault',
    area: 'memoria',
    lessons: ['2.7'],
  },
  {
    id: 'memoria.rimpiazzo',
    label: 'Rimpiazzo delle pagine e thrashing',
    area: 'memoria',
    lessons: ['2.7'],
  },
  // Concorrenza
  {
    id: 'concorrenza.thread',
    label: 'Thread, race condition e sezione critica',
    area: 'concorrenza',
    lessons: ['3.1'],
  },
  {
    id: 'concorrenza.lock',
    label: 'Lock: hardware atomico, spin e sleep',
    area: 'concorrenza',
    lessons: ['3.2'],
  },
  {
    id: 'concorrenza.cv',
    label: 'Variabili di condizione e produttore-consumatore',
    area: 'concorrenza',
    lessons: ['3.3'],
  },
  { id: 'concorrenza.semafori', label: 'Semafori', area: 'concorrenza', lessons: ['3.4'] },
  {
    id: 'concorrenza.deadlock',
    label: 'Deadlock: condizioni, prevenzione, Banchiere, rilevamento',
    area: 'concorrenza',
    lessons: ['3.5'],
  },
  // Persistenza
  {
    id: 'persistenza.io',
    label: 'Dispositivi di I/O, polling, interrupt e DMA',
    area: 'persistenza',
    lessons: ['4.1'],
  },
  {
    id: 'persistenza.hdd',
    label: 'Hard disk: tempi di accesso',
    area: 'persistenza',
    lessons: ['4.2'],
  },
  {
    id: 'persistenza.disk-scheduling',
    label: 'Scheduling del disco',
    area: 'persistenza',
    lessons: ['4.2', '4.3'],
  },
  {
    id: 'persistenza.ssd',
    label: 'SSD: flash, FTL e usura',
    area: 'persistenza',
    lessons: ['4.3'],
  },
  {
    id: 'persistenza.file-api',
    label: 'File, directory, descrittori e link',
    area: 'persistenza',
    lessons: ['4.4'],
  },
  {
    id: 'persistenza.fs-strutture',
    label: 'Strutture su disco: inode, bitmap, directory',
    area: 'persistenza',
    lessons: ['4.5'],
  },
  {
    id: 'persistenza.fs-operazioni',
    label: 'Accessi al disco delle operazioni, cache e journaling',
    area: 'persistenza',
    lessons: ['4.5b'],
  },
  // Avanzati (Fase 6, slide non ancora disponibili)
  { id: 'avanzati.sicurezza', label: 'Sicurezza e protezione', area: 'avanzati', lessons: ['5.1'] },
  {
    id: 'avanzati.virtualizzazione',
    label: 'VM, hypervisor e container',
    area: 'avanzati',
    lessons: ['5.2'],
  },
  { id: 'avanzati.distribuiti', label: 'Sistemi distribuiti', area: 'avanzati', lessons: ['5.3'] },
  {
    id: 'avanzati.mobile',
    label: 'Sistemi operativi mobile',
    area: 'avanzati',
    lessons: ['5.4', '5.5'],
  },
];
