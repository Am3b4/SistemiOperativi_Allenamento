# PIANO — Fasi di sviluppo

Ogni fase si apre con `/fase` e si chiude con `/handoff` (vedi `PROMPT.md`). Alla chiusura di **ogni** fase: lint, test, build, `check:copyright`, `check:size` verdi (UAC-27, UAC-28, UAC-31) e `originality-check` sui contenuti nuovi (UAC-10).

Suggerimento subagent: i generatori di una fase sono indipendenti tra loro → `engine-dev` in parallelo per famiglie disgiunte; la banca di teoria per lezioni diverse → `content-writer` in parallelo.

---

## Fase 1 — Motore quiz, Allenamento, Fondamenti e Scheduling

**Obiettivo**: il primo ciclo d'uso completo: scegli lezione/tipologia → rispondi → correzione con spiegazione.

Passi:
1. `content/kinds.ts` (catalogo completo di PRD §4) + `content/exam.ts` (quote di PRD §6) + test di coerenza con `content/topics.ts`.
2. `src/engine/question.ts`: tipi `BankItem`/`Question`/`Generator`, `buildQuestion(item, seed)` (mescolamento con `rng`), validazione degli item; registro generatori `src/generators/index.ts` (`generate(kind, seed, difficulty)`, id `gen:<kind>:<seed>`).
3. `src/engine/scoring.ts`: S, voto con T, DSA (tempo extra / domande ridotte con riproporzionamento).
4. `src/engine/scheduling.ts`: FCFS, SJF, SRTF, RR (con convenzione coda), burst I/O; output = timeline + metriche per processo. MLFQ, decay FreeBSD, lottery, stride, CFS in `src/engine/sched-advanced.ts`.
5. Generatori: `sched.fcfs`, `sched.sjf`, `sched.srtf`, `sched.rr`, `sched.io`, `sched2.mlfq`, `sched2.decay`, `sched2.lottery`, `sched2.stride`, `sched2.cfs`, `proc.fork`, `arch.cache`, `c.puntatori` (distrattori da errori tipici, spiegazione con Gantt testuale).
6. Banca teoria Lez. 1.1, 1.2, 1.3, 1.4, 2.1, 2.2, 2.3 (≥ 25 ciascuna) in `content/bank/<lezione>.ts`, caricata lazy.
7. Storage tentativi (`src/storage/attempts.ts`) e pagina `src/ui/pages/Training.tsx` (filtri, correzione, «Nuovi dati», tastiera, annunci `aria-live`).

UAC: 1, 2, 3, 4, 7, 8, 9 (parziale: lezioni della fase), 10, 12, 30.
Checkpoint: Allenamento funzionante su `#/allenamento/2.2/sched.rr` con dati sempre nuovi e risposte verificate.

## Fase 2 — Simulazione d'esame e Memoria

**Obiettivo**: la prova completa come all'appello e la copertura della virtualizzazione della memoria.

Passi:
1. `src/engine/memory.ts`: rilocazione base/bounds, allocazione contigua (first/best/worst/next-fit), segmentazione, paging (VPN/offset/fisico, dimensioni), EMAT/EAT, multi-level, TLB su array; `src/engine/replacement.ts`: FIFO, LRU, OPT, Clock. *(Realizzato dividendo per lezione: `memory.ts` 2.4–2.5, `tlb.ts` 2.6, `replacement.ts` 2.7.)*
2. Generatori: `mem.rilocazione`, `mem.alloc`, `seg.traduzione`, `pag.indirizzo`, `pag.dimensioni`, `tlb.emat`, `tlb.multilivello`, `tlb.array`, `vm.rimpiazzo`, `vm.eat`.
3. Banca teoria Lez. 2.4, 2.5, 2.6, 2.7.
4. `src/engine/exam.ts`: composizione da seed (quote, no duplicati, ≤ 2 per tipologia G), stato della sessione serializzabile, consegna, punteggio per area.
5. `src/ui/pages/Exam.tsx`: avvio (T, DSA), timer con annunci, tabellone 1..48, «da rivedere», ripresa dopo chiusura pagina, consegna automatica, revisione con filtro «solo errori»; prova condivisa `#/simulazione/condivisa/<seed>`; stampa fascicolo con/senza soluzioni.

UAC: 3, 5, 9 (parziale), 10, 13, 14, 15, 16, 17, 18.
Checkpoint: simulazione da 48 domande completabile e ripristinabile; stesso seed → stessa prova.

## Fase 3 — Concorrenza e Persistenza

**Obiettivo**: copertura completa delle Parti 3 e 4.

Passi:
1. `src/engine/concurrency.ts`: interleaving contatore, ticket lock, trace semafori, Banchiere, rilevamento (RAG/matrici).
2. `src/engine/storage-dev.ts`: costi I/O (polling/interrupt/DMA), tempo d'accesso HDD, scheduling disco (FCFS, SSTF, SCAN, C-SCAN, LOOK, C-LOOK), SSD (WAF, endurance, IOPS); `src/engine/filesystem.ts`: fd/offset dopo fork/dup, link count, inode (puntatori diretti/indiretti, dimensione max, posizione inode), layout, conteggio I/O di open/read/create/write con/senza journal.
3. Generatori: `thr.interleaving`, `lock.ticket`, `sem.trace`, `dl.banchiere`, `dl.rilevamento`, `io.costi`, `disk.tempo`, `disk.scheduling`, `ssd.calcoli`, `fs.fd`, `fsi.inode`, `fsi.layout`, `fsi2.io`.
4. Banca teoria Lez. 3.1–3.5, 4.1–4.5 (Parte I e II), incluse `cv.bug`.

UAC: 3, 6, 8, 9 (completo Parti 1–4), 10, 13 (aggiornato con tutte le aree).
Checkpoint: la Simulazione pesca da tutte le aree con le quote di PRD §6.

## Fase 4 — Teoria, Guide e Formulario

**Obiettivo**: studiare senza uscire dal sito.

Passi:
1. Schede `content/theory/<lezione>.md` (una per lezione, sintesi originale con ancore stabili) e indice; pagina `Theory.tsx` con ricerca full-text normalizzata (accenti/maiuscole), caricamento lazy.
2. `TheoryDrawer.tsx` aperto dal pulsante «Teoria» del quesito tramite `theoryRef`; completare `theoryRef` nella banca.
3. Guide «da zero» `content/theory/guida.<famiglia>.md` (scheduling base, MLFQ/lottery/stride/CFS, rilocazione/allocazione, paging e dimensioni, TLB/EAT/multilivello, rimpiazzo pagine, fork, semafori/Banchiere, disco, inode/I/O FS) con esempi i cui numeri vengono da test; pagina `Guides.tsx`.
4. `FormulaDialog.tsx` (PRD §7), disattivato in Simulazione.

UAC: 11, 19, 20, 21, 10.
Checkpoint: da ogni quesito si apre la teoria pertinente; ogni famiglia di esercizi ha la sua guida.

## Fase 5 — Ripasso, Statistiche, Sprint, Preferiti

**Obiettivo**: studio nel tempo e punti deboli.

Passi:
1. `src/storage/review.ts` (Leitner 4 box) + `Review.tsx`.
2. `src/storage/stats.ts` (aggregati per lezione/tipologia, prontezza, heatmap, storico simulazioni) + `Stats.tsx` con countdown alla data d'appello e backup/import JSON validato.
3. Sprint lampo da Home (`#/allenamento/sprint`).
4. `src/ui/bookmarks.ts` + `Bookmarks.tsx` (allenamento sui preferiti).
5. Home aggiornata: riepilogo prontezza, ripassi in scadenza, countdown.

UAC: 22, 23, 24, 25, 26, 29, 30.
Checkpoint: un errore in Allenamento ricompare nel Ripasso il giorno dopo; backup/import senza perdite.

## Fase 6 — Parte 5 (Argomenti avanzati) e rifinitura

**Prerequisito**: PDF delle lezioni 5.x in `Lezioni/` → `python scripts/extract_pdfs.py` e aggiornamento di `.local/esami-digest.md` §5.

Passi:
1. Tipologie `avz.*` (sicurezza, VM/hypervisor/container, sistemi distribuiti, SO mobile) in `content/kinds.ts` e `content/topics.ts`; eventuali generatori se le slide contengono calcoli.
2. Banca teoria Lez. 5.x e schede di teoria.
3. Aggiornamento quote d'esame (`content/exam.ts`) per includere la Parte 5.
4. Revisione finale: accessibilità, testi, prestazioni, eventuali appelli reali arrivati in `Esami/` (riallineare formato e difficoltà).

UAC: 8, 9, 10, 13, 27–31.
Checkpoint: tutte le 5 parti del programma coperte in Allenamento e Simulazione.
