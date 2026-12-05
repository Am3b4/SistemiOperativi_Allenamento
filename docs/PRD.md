# PRD — Allenamento Sistemi Operativi

## 1. Obiettivo

PWA offline, 100% client-side, per allenarsi allo **scritto di Sistemi Operativi** (L-31 Informatica, a.a. 2026/27, I canale) con domande e prove nel formato reale dell'esame: velocità, precisione sui calcoli e copertura di tutte le lezioni.

Non obiettivi: preparazione all'orale (facoltativo), account/sincronizzazione cloud, contenuti copiati dalle slide o dai fogli del corso.

## 2. Formato d'esame (fonte: regole ufficiali, Lez. 1.1)

| Voce | Valore |
|---|---|
| Domande | 48, scelta multipla a 4 opzioni (A–D), una sola corretta |
| Tempo | 30 minuti, timer unico (~37 s/domanda) |
| Contenuto | teoria + mini-esercizi numerici nello stesso formato |
| Punteggio | corretta **+2**, non data **0**, errata **−1** → S = 2·C − E ∈ [−48, 96] |
| Voto | `INS` se S < T, altrimenti `V = 18 + 6·(S − T)/(96 − T)` → [18, 24] |
| Soglia T | variabile per appello; default **42**, configurabile in Impostazioni |
| Orale | facoltativo, ±8 (non simulato) |
| DSA | regole da confermare col docente: default +30% di tempo, configurabile (tempo extra % oppure numero domande ridotto) |

Arrotondamento mostrato: voto con 2 decimali e voto intero (arrotondato al più vicino). Archetipo: **`quiz-raffica`** con **generatori parametrici** che producono quesiti MCQ.

## 3. Requisiti funzionali

| ID | Requisito | Fase |
|---|---|---|
| F1 | **Motore quesiti**: schema unico (§5) per quesiti di banca e generati; opzioni mescolate in modo deterministico da seed; spiegazione e note per opzione | 1 |
| F2 | **Generatori MCQ** per ogni tipologia `generatore` di §4: risposta calcolata dal motore, 3 distrattori distinti derivati da errori tipici, id `gen:<kind>:<seed>:<difficoltà>` riproducibile | 1–3 |
| F3 | **Banca di teoria** originale: ≥ 25 quesiti per lezione (Parti 1–4), con lezione, argomento, tipologia, difficoltà 1–3 | 1–3 |
| F4 | **Allenamento**: filtro Lezione → Tipologia (multi-selezione), difficoltà, solo teoria / solo esercizi; correzione immediata, «Mostra soluzione», «Nuovi dati» per i generati; tasti `1–4`/`A–D`, `Invio` | 1 |
| F5 | **Punteggio**: S, voto con T configurabile, conteggi C/E/B, percentuale; funzioni pure testate | 1 |
| F6 | **Simulazione**: 48 domande in 30', composizione per area (§6), tabellone `1..48` con stato (risposta/da rivedere/vuota), consegna manuale o a tempo scaduto, ripresa dopo chiusura pagina | 2 |
| F7 | **Revisione post-consegna**: voto, esito vs soglia, filtro «solo errori», spiegazioni, tempo per domanda, punteggio per area | 2 |
| F8 | **Modalità DSA**: tempo extra % o domande ridotte (punteggio massimo riproporzionato), configurabile | 2 |
| F9 | **Prova condivisa**: `#/simulazione/condivisa/<seed>` genera esattamente la stessa prova (domande, dati, ordine opzioni) | 2 |
| F10 | **Stampa fascicolo** (`@media print`): prova con o senza soluzioni | 2 |
| F11 | **Teoria consultabile**: schede Markdown per lezione, ancore stabili, ricerca full-text, `TheoryDrawer` apribile dal quesito (link `theoryRef`) | 4 |
| F12 | **Guide «da zero»**: procedura passo-passo per ogni famiglia di esercizi (scheduling, paging, TLB/EAT, rimpiazzo, disco, MLFQ/lottery/stride/CFS, inode, Banchiere…) con esempio originale verificato | 4 |
| F13 | **Formulario / Bigino**: dialog con formule e convenzioni (§7), non disponibile durante la Simulazione | 4 |
| F14 | **Ripasso spaziato Leitner** a 4 box (1 → 3 → 7 → 14 giorni); errori e domande «non so» entrano nel box 1; i generati si ripropongono con la stessa tipologia e nuovi dati | 5 |
| F15 | **Statistiche**: accuratezza e tempo medio per lezione/tipologia, storico simulazioni, **prontezza** (S stimato vs T), heatmap giornaliera, **countdown** alla data d'appello, **backup/import JSON** validato | 5 |
| F16 | **Sprint lampo**: 10 domande sulle 3 tipologie più deboli (min. 5 tentativi), dalla Home | 5 |
| F17 | **Preferiti**: segnalibro su qualsiasi quesito (i generati salvano `kind+seed`), pagina elenco e allenamento sui preferiti | 5 |
| F18 | **Parte 5** (sicurezza, VM/container, distribuiti, SO mobile): tipologie e banca quando le slide saranno disponibili | 6 |

Requisiti trasversali: italiano, WCAG AA (AAA in alto contrasto), DSA, tastiera completa, offline (PWA), zero rete esterna, bundle iniziale < 300 KB gzip (banche e pagine caricate lazy).

## 4. Catalogo tipologie per lezione

`T` = quesiti di teoria in banca statica; `G` = generatore parametrico. ID stabili, definiti in `content/kinds.ts`.

| Lez. | Tipologia (`kind`) | Tipo | Contenuto |
|---|---|---|---|
| 1.1 | `arch.teoria` | T | von Neumann, ciclo fetch-decode-execute, registri (PC, IR, SP), gerarchia memoria, località, cache, bus |
| 1.1 | `arch.cache` | G | tempo medio di accesso con cache (hit rate, tempi), conversioni di unità/potenze di 2 |
| 1.2 | `intro.teoria` | T | astrazioni SO, user/kernel mode, istruzioni privilegiate, syscall, timer, protezione |
| 1.2 | `intro.eventi` | T | classificare interrupt / trap / eccezione / syscall e cosa succede passo per passo |
| 1.3 | `c.teoria` | T | scope e lifetime, tipi e `sizeof`, array, stringhe, puntatori |
| 1.3 | `c.puntatori` | G | aritmetica dei puntatori: indirizzo di `p + k`, `&a[i][j]`, differenza tra puntatori, dato tipo e indirizzo base |
| 1.3 | `c.output` | T | output di brevi snippet C originali (puntatori, stringhe, array) |
| 1.4 | `c2.teoria` | T | stack frame, heap e `malloc/free`, bug di memoria, preprocessore, fasi di compilazione, linking statico/dinamico |
| 1.4 | `c2.segmenti` | T | in quale area (testo, dati, BSS, heap, stack) risiede un oggetto; durata e visibilità |
| 2.1 | `proc.teoria` | T | processo, stati e transizioni, PCB, `fork/exec/wait/exit/kill/pipe/dup2`, zombie/orfani |
| 2.1 | `proc.fork` | G | numero di processi creati / righe stampate da `fork()` in sequenza, cicli e condizioni |
| 2.2 | `sched.teoria` | T | metriche, convoy effect, preemption, ottimalità SJF/STCF, trade-off del quanto RR |
| 2.2 | `sched.fcfs` | G | FCFS con/senza arrivi: attesa, turnaround o risposta medi |
| 2.2 | `sched.sjf` | G | SJF non preemptive |
| 2.2 | `sched.srtf` | G | SRTF/STCF preemptive |
| 2.2 | `sched.rr` | G | Round Robin con quanto q (convenzione coda del corso) |
| 2.2 | `sched.io` | G | RR/FCFS con burst CPU–I/O alternati |
| 2.3 | `sched2.teoria` | T | 5 regole MLFQ, gaming, boost, proportional share, CFS (vruntime, nice, red-black tree) |
| 2.3 | `sched2.mlfq` | G | declassamento/allotment, tempo nella coda bassa, istante di fine, boost |
| 2.3 | `sched2.decay` | G | priorità FreeBSD con decadimento di `cpu_usage` |
| 2.3 | `sched2.lottery` | G | probabilità/quote, assegnazione da estrazioni, valute (ticket currency), unfairness |
| 2.3 | `sched2.stride` | G | stride = W/ticket, sequenza dei vincitori, pass dei nuovi processi |
| 2.3 | `sched2.cfs` | G | Δvruntime pesato, time slice `max(latency/n, min_gran)`, quota per peso, vruntime al risveglio |
| 2.4 | `mem.teoria` | T | address space, rilocazione statica/dinamica, binding (compile/load/run time), base/bounds, frammentazione |
| 2.4 | `mem.rilocazione` | G | logico ↔ fisico con base/bounds, rilevazione fuori limite |
| 2.4 | `mem.alloc` | G | first/best/worst/next-fit su lista di buchi, spazio residuo, frammentazione esterna |
| 2.5 | `pag.teoria` | T | segmentazione vs paging, PTE (valid, protection, present, dirty, reference), frammentazione interna |
| 2.5 | `seg.traduzione` | G | traduzione con bit di segmento, stack che cresce verso il basso, segmentation fault |
| 2.5 | `pag.indirizzo` | G | VPN/offset (anche page size non potenza di 2), indirizzo fisico dato frame |
| 2.5 | `pag.dimensioni` | G | numero di pagine/PTE, bit di VPN/offset, dimensione page table lineare |
| 2.6 | `tlb.teoria` | T | TLB, località, ASID, gestione HW/SW, coverage, huge pages, page table multilivello/inverted |
| 2.6 | `tlb.emat` | G | EMAT con hit rate TLB (1 o più livelli di page table) |
| 2.6 | `tlb.multilivello` | G | numero di livelli, bit per livello, memoria risparmiata vs tabella lineare |
| 2.6 | `tlb.array` | G | hit/miss TLB scorrendo un array dati page size e dimensione elementi |
| 2.7 | `vm.teoria` | T | swap, present bit, gestione page fault, OPT, Belady, LRU e approssimazioni, thrashing, working set |
| 2.7 | `vm.rimpiazzo` | G | numero di page fault (FIFO, LRU, OPT, Clock) su stringa di riferimenti, frame finali |
| 2.7 | `vm.eat` | G | tempo di accesso effettivo con probabilità di page fault |
| 3.1 | `thr.teoria` | T | thread vs processo, stato condiviso/privato, `pthread_create/join`, race, sezione critica, atomicità |
| 3.1 | `thr.interleaving` | G | valori finali possibili di un contatore condiviso con N incrementi non atomici |
| 3.2 | `lock.teoria` | T | interrupt off, Peterson, TAS, CAS, fetch-and-add/ticket, spin vs sleep, futex, two-phase |
| 3.2 | `lock.ticket` | G | trace di ticket lock: chi acquisisce, valori di `ticket/turn` |
| 3.3 | `cv.teoria` | T | wait/signal, rilascio atomico del lock, Mesa vs Hoare, `while`, produttore-consumatore, broadcast |
| 3.3 | `cv.bug` | T | individuare il bug in frammenti originali di sincronizzazione |
| 3.4 | `sem.teoria` | T | semafori binari/ordinamento/contatori, invarianti, filosofi, zemaphore |
| 3.4 | `sem.trace` | G | valore del semaforo e thread bloccati dopo una sequenza di `wait/post` |
| 3.5 | `dl.teoria` | T | condizioni di Coffman, prevenzione, evitamento, rilevamento, ostrich, bug non-deadlock |
| 3.5 | `dl.banchiere` | G | stato sicuro/sequenza sicura, richiesta accolta o negata, matrice Need |
| 3.5 | `dl.rilevamento` | G | deadlock in RAG / wait-for graph o matrici multi-istanza |
| 4.1 | `io.teoria` | T | dispositivo canonico, polling vs interrupt, PIO vs DMA, driver, bus |
| 4.1 | `io.costi` | G | costo del polling / overhead interrupt / convenienza DMA |
| 4.2 | `disk.teoria` | T | geometria, zone, cache del disco, componenti del tempo d'accesso, starvation |
| 4.2 | `disk.tempo` | G | T_seek + T_rot (da RPM) + T_transfer, transfer rate, throughput random vs sequenziale |
| 4.2 | `disk.scheduling` | G | FCFS, SSTF, SCAN, C-SCAN, LOOK, C-LOOK: ordine di servizio e distanza totale |
| 4.3 | `ssd.teoria` | T | NAND (pagine/blocchi/erase), FTL, garbage collection, wear leveling, TRIM, scheduler Linux |
| 4.3 | `ssd.calcoli` | G | write amplification, endurance (TBW/anni), IOPS e queue depth |
| 4.4 | `fs.teoria` | T | file/directory, `open/read/write/lseek/fsync`, fd e open file table, link hard/soft, permessi, mount |
| 4.4 | `fs.fd` | G | offset condiviso dopo `fork/dup`, link count dopo `link/unlink` |
| 4.5 | `fsi.teoria` | T | superblock, bitmap, inode table, inode e puntatori, directory, free space |
| 4.5 | `fsi.inode` | G | dimensione massima del file, livello di puntatore che serve il byte X, posizione dell'inode n su disco |
| 4.5 | `fsi.layout` | G | dimensionamento delle regioni di un file system |
| 4.5b | `fsi2.teoria` | T | page cache, write buffering, `fsync`, crash consistency, journaling, ext4 |
| 4.5b | `fsi2.io` | G | blocchi letti/scritti da `open/read/create/write` su un percorso, con/senza journal |
| 5.x | `avz.*` | T | riservato (Fase 6) |

## 5. Modello dati

```ts
type KindId = string; // es. 'pag.indirizzo'
interface KindDef {
  id: KindId; lesson: LessonId; topic: TopicId; label: string;
  mode: 'teoria' | 'generatore'; examArea: ExamArea;
}
/** Quesito di banca: la risposta è sempre `answer`; l'ordine viene mescolato a runtime. */
interface BankItem {
  id: string;                 // 'b:2.5:003' (stabile, mai riusato)
  kind: KindId;
  difficulty: 1 | 2 | 3;
  stem: string;               // Markdown leggero (codice, <sup>/<sub>, tabelle)
  answer: string;
  distractors: [string, string, string];
  explanation: string;        // perché la risposta è giusta (+ passaggi)
  notes?: [string?, string?, string?]; // perché ciascun distrattore è sbagliato
  fixedOrder?: boolean;       // per opzioni tipo «Tutte le precedenti»
  theoryRef?: string;         // 'scheda#ancora'
  sourceRef?: string;         // 'Lez. 2.5'
}
/** Generatore: puro e deterministico. */
type Generator = (rng: Rng, difficulty: 1 | 2 | 3) => Omit<BankItem, 'id' | 'kind'>;
/** Quesito pronto da mostrare (banca o generato, opzioni già mescolate). */
interface Question {
  id: string;                 // banca: 'b:…'; generato: 'gen:<kind>:<seed>'
  kind: KindId; lesson: LessonId; topic: TopicId; difficulty: 1 | 2 | 3;
  stem: string; options: [string, string, string, string]; correct: 0 | 1 | 2 | 3;
  explanation: string; notes: (string | undefined)[]; theoryRef?: string;
}
```

Regole dei generatori: valori calcolati da funzioni di `src/engine/` testate; 4 opzioni testualmente distinte (se un errore tipico coincide con la risposta si usa un altro errore o un valore vicino plausibile); numeri con la stessa unità e lo stesso numero di decimali; spiegazione con i passaggi (tabella/Gantt testuale ove utile). Formato numerico: **punto decimale**, come nei fogli del corso (es. `10.25 ms`).

Persistenza (IndexedDB `allenamento-so`, `localStorage` con prefisso `so-`): tentativi `{qid, kind, lesson, outcome, ms, ts, mode}` (`attempts`), carte Leitner `{id, kind, lesson, box, due, difficulty, lapses, updated}` (`review`, id `gen:<kind>` per i generati), prova in corso e storico `h-<startedAt>` (`exams`); in `localStorage`: `so-exam` (T, DSA), `so-appello` (data d'appello), `so-bookmarks` (preferiti), `so-theme`, `so-a11y`. Backup JSON `{app, version: 1, exportedAt, db, local}` con validazione completa prima dell'import, che sostituisce tutto in un'unica transazione.

## 6. Composizione della Simulazione (48 domande)

| Area | Lezioni | Domande | di cui esercizi (G) |
|---|---|---:|---:|
| Fondamenti e C | 1.1–1.4 | 6 | 1–2 |
| Processi e scheduling | 2.1–2.3 | 11 | 6–7 |
| Memoria | 2.4–2.7 | 13 | 7–8 |
| Concorrenza | 3.1–3.5 | 9 | 2–3 |
| Persistenza | 4.1–4.5 | 9 | 4–5 |

Totale ~50% teoria / ~50% esercizi, come nei fogli del corso. Pesi in `content/exam.ts` (modificabili; Parte 5 aggiunta in Fase 6 riducendo proporzionalmente le altre aree). Nessun duplicato per id; al massimo 2 quesiti della stessa tipologia `G`. Selezione e dati derivati solo dal seed della prova. Finché un'area non ha contenuti (fasi successive) la sua quota si ridistribuisce in proporzione sulle altre, mantenendo 48 domande; le domande sono ordinate per lezione. La prova condivisa (F9) ha sempre 48 domande: con DSA vale solo il tempo extra.

## 7. Formulario (contenuto minimo)

Tempo di attesa = completamento − arrivo − burst CPU (− I/O); turnaround = completamento − arrivo; risposta = primo avvio − arrivo · coda RR: nuovi arrivi prima del processo prelazionato · EMAT = h·(t_TLB + t_M) + (1 − h)·(t_TLB + (L + 1)·t_M) · EAT = p·t_fault + (1 − p)·t_M · fisico = frame·page + offset · livelli = ⌈bit VPN / log<sub>2</sub>(page/PTE)⌉ · T_accesso disco = seek + rotazione + transfer, rotazione media = ½ giro · stride = W/ticket · Δvruntime = Δt·1024/w · slice = max(latency/n, min_gran) · voto = 18 + 6·(S − T)/(96 − T).

## 8. Vincoli

- Copyright: vedi `CLAUDE.md` e `docs/CONTENUTI.md`; nessun dato numerico o esempio identico ai fogli/slide del corso.
- Stack fisso (Preact + TS + Vite + Vitest), nessuna nuova dipendenza senza approvazione.
- Motori puri in `src/engine/`, `src/generators/`.
