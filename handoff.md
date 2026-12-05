# HANDOFF — stato del progetto

> Indice compatto dello stato tra sessioni (tenere sotto ~150 righe). I dettagli restano nel codice e in `docs/`.

## Stato attuale

| Campo | Valore |
|---|---|
| Ultimo aggiornamento | 2026-12-05 |
| Fase completata | Fase 5 — Ripasso, Statistiche, Sprint, Preferiti |
| **Prossima fase** | **Fase 6 — Parte 5 (Argomenti avanzati) e rifinitura** (servono le slide della Parte 5 in `Lezioni/`) |
| Stato della fase in corso | Da avviare |
| Repository git | locale, branch `main`, remote `origin` (`Am3b4/SistemiOperativi_Allenamento`) |
| URL GitHub Pages | `https://am3b4.github.io/SistemiOperativi_Allenamento/` (workflow configurato; abilitare Pages su `GitHub Actions` in Settings → Pages) |

## Checkpoint della fase in corso

- [ ] (da compilare all'avvio della fase)

## Decisioni prese (non ridiscutere)

- Stack fisso: Vite + TypeScript + Preact, router a hash `#/...`, Vitest, ESLint + Prettier (`LF`), PWA offline via `scripts/pwa-sw-plugin.mjs`.
- Accessibilità base inclusa: tema Chiaro/Scuro/Sistema (WCAG AA), pannello Accessibilità (scala font, Alto contrasto AAA, Lettura facilitata DSA, `prefers-reduced-motion`, `forced-colors`), stampa PDF nero su bianco.
- Zero telemetria e zero CDN/risorse di rete esterne; salvataggio locale (IndexedDB `allenamento-so`, `localStorage` con prefisso `so-`).
- **Formato esame** (regole ufficiali, Lez. 1.1): 48 MCQ a 4 opzioni in 30', +2 / 0 / −1, `V = 18 + 6·(S−T)/(96−T)`, max 24, soglia T configurabile (default 42). Non si usa la scala "su 30" di `MATERIA.md`.
- **Archetipo**: `quiz-raffica` a timer unico (non multi-fase) + generatori parametrici che producono MCQ con distrattori da errori tipici.
- **Catalogo tipologie per lezione** in `docs/PRD.md` §4 (T = banca teoria, G = generatore); filtro Allenamento Lezione → Tipologia.
- Composizione Simulazione: PRD §6 (~50% teoria / 50% esercizi, quote per area).
- Convenzioni del corso nei motori: attesa = completamento − arrivo − burst (− I/O); RR: nuovi arrivi in coda prima del prelazionato; C-SCAN conta il salto; unità binarie; punto decimale nei numeri.
- Le chiavi dei fogli di esercizi del corso contengono errori: valori sempre calcolati dal motore.
- DSA: default +30% tempo, configurabile (regole reali da chiedere al docente).
- Formule con Unicode e `<sup>/<sub>`: niente KaTeX.
- **Parte 5** (avanzati): rimandata alla Fase 6, quando l'utente aggiungerà le slide.
- **Git**: commit locali consentiti senza chiedere a ogni checkpoint (`fase N: <passo>`); creazione repo GitHub e `push` solo con conferma.
- **Id dei generati**: `gen:<kind>:<seed>:<difficoltà>` (la difficoltà serve a rigenerare; `gen:<kind>:<seed>` = difficoltà 2). Banca: `b:<lezione>:<nnn>`. `fixedOrder` + `answerPos` (default ultima) per «Tutte le precedenti».
- Spareggi scheduling: a pari istante entrano in coda nuovi arrivi → rientri da I/O → prelazionato RR; SJF/SRTF a parità di resto vince l'arrivo più basso; SRTF prelaziona solo con resto strettamente minore. Cache: modello sequenziale `t_c + (1−h)·t_m` o parallelo `h·t_c + (1−h)·t_m`, sempre dichiarato nello stem.
- MLFQ (generatori): nuovo arrivo davanti al job il cui slice scade nello stesso istante; job prelazionato resta in testa alla coda con slice intero; boost in ordine alfabetico. Decay: `usage ← (usage + tick)/2` ogni secondo, P più basso = più prioritario. CFS: slice = max(latency/n, min_gran) senza pesi (come le slide). Convenzioni sempre dichiarate nello stem.
- Banca: la risposta non può essere l'opzione strettamente più lunga in oltre il 40% degli item di una lezione (test in `content/bank/bank.test.ts`). File banca: `content/bank/<lezione con '-'>.ts`.
- Test che usano moduli Node: `*.node.test.ts` (esclusi da `tsc`, nessun `@types/node`).
- `src/engine/`, `src/generators/`, `src/figures/`: ESLint vieta import di Preact/UI/storage e i globali DOM (`window`, `document`, `localStorage`, `indexedDB`…).
- Motori di memoria divisi per lezione (`memory.ts` 2.4–2.5, `tlb.ts` 2.6, `replacement.ts` 2.7). Convenzioni (dichiarate negli stem): EMAT = h·(t_TLB+t_M) + (1−h)·(t_TLB+(L+1)·t_M); OPT a parità sfratta la pagina caricata da più tempo; Clock con use bit a 1 al caricamento, lancetta da 0 che avanza dopo ogni rimpiazzo; next-fit riparte dal buco successivo all'ultimo usato; stack: fisico = base + (offset − max segmento).
- Convenzioni Fase 3 (dichiarate negli stem): semafori in semantica **POSIX** come le slide (valore mai negativo; nei generatori `post` con attesi sveglia il primo in FIFO, che completa la wait), Dijkstra a valori negativi solo come variante dichiarata a d3; ticket lock con FAA, `unlock` = `turn++`; Banchiere/rilevamento: a ogni passo il processo eseguibile di indice più basso, nel rilevamento un processo senza allocazione è già terminato. Disco: KB/MB decimali (dichiarati), SSTF a parità sceglie il cilindro minore, C-LOOK conta il salto alla richiesta più lontana; WAF = pagine del blocco / pagine liberate. FS: fd 0–2 occupati, open/dup danno il più basso libero; inode e blocchi numerati da 0, unità binarie; conteggio I/O con le regole della Lez. 4.5 Parte II (atime non contato, blocco letto una volta per chiamata); data journaling = 2J + 2 scritture.
- Simulazione finché mancano aree (Fasi 3–6): le quote delle aree senza contenuti si ridistribuiscono in proporzione sulle aree disponibili (sempre 48 domande). Le aree entrano da sole appena hanno banca o generatori.
- Simulazione: la prova condivisa ha sempre 48 domande (DSA solo come tempo extra); le domande sono ordinate per lezione; il tempo a pagina chiusa scorre ma non si attribuisce alla domanda corrente. Preferenze in `localStorage` `so-exam`; prova corrente in IndexedDB `exams/current`, storico in `exams/h-<startedAt>` (+ tentativi `mode: 'simulazione'`).
- Teoria (Fase 4): scheda = `content/theory/<lezione con '-'>.md`, guida = `guida.<famiglia>.md` con ancora per tipologia = id con `-`; `theoryRef` = `'scheda#ancora'`, default dei generati in `KIND_THEORY` (`content/theory/index.ts`). Il pannello `TheoryDrawer` apre i link a schede/guide al suo interno (l'allenamento non si perde). Formulario: pulsante nell'header, nascosto su tutta la rotta `#/simulazione` (anche in revisione).
- Moduli inclusi: Leitner, Statistiche/Prontezza/Heatmap/Countdown/Backup, Teoria + TheoryDrawer + ricerca, Guide da zero, Sprint, Formulario, Preferiti, Stampa, Prova condivisa via seed.
- Leitner (Fase 5): errori e «Mostra soluzione»/vuote da qualsiasi modalità (Simulazione inclusa) ⇒ box 1, scadenza domani; corretta promuove solo se la carta è in scadenza; corretta nel box 4 ⇒ carta ritirata. Generati: una carta per tipologia `gen:<kind>` con la difficoltà dell'ultimo errore. Giorni = calendario locale (`dayIndex`). Tutte le registrazioni passano da `recordAnswers` (tentativi + carte, in sequenza).
- Statistiche (Fase 5): prontezza = Σ quota_area × punti medi per domanda (+2/0/−1, blank inclusi) sugli ultimi 40 tentativi dell'area; aree con < 5 tentativi usano la media generale (stima «parziale»). Punti deboli = tipologie con ≥ 5 tentativi, accuratezza crescente. Heatmap 120 giorni a colonne-settimana (lun in alto). Data d'appello in `localStorage` `so-appello`; preferenze Simulazione in `src/ui/prefs.ts` (leggero, senza generatori).
- Backup JSON `{app:'allenamento-so', version:1, exportedAt, db:{collezione:[[chiave,valore]]}, local:{'so-*':string}}`: import = validazione completa poi sostituzione totale (transazione IDB unica, poi `so-*`), quindi ricarica della pagina.
- Sprint: 3 tipologie più deboli tra quelle disponibili (pari accuratezza ⇒ più tentativi prima), completate a caso se meno di 3 hanno ≥ 5 tentativi; 10 domande a turno (la più debole riceve la 10ª), banca senza ripetizioni, generati a difficoltà casuale; niente «Salta». `#/allenamento/sprint` è gestito dentro `Training.tsx`.
- Preferiti in `localStorage` `so-bookmarks` (array `{id,kind,lesson,ts}`, più recenti in testa); i generati salvano l'id completo e tornano identici. L'allenamento sui preferiti registra in modalità `allenamento`.
- Schede di teoria senza calcoli svolti (solo formule simboliche); gli esempi numerici stanno solo nelle guide, verificati da `content/theory/guide-*.test.ts`. La ricerca copre schede e guide, non la banca. Esclusi: «Trova l'errore», Laboratorio interattivo.

## Problemi aperti / debito tecnico

- Mancano appelli reali (`Esami/`): formato dedotto da regole ufficiali + fogli di esercizi. Se arrivano, rieseguire l'estrazione e riallineare difficoltà/quote.
- Regole DSA da confermare col docente.
- Slide Parte 5 mancanti.
- UAC-10: Fase 1 OK dopo 3 correzioni, Fase 2 dopo 3, Fase 3 dopo 9, Fase 4 dopo 9 (6 passaggi di schede, 3 esempi di guide con dati delle slide: I/O-SSD, semaforo, CFS). I passaggi corretti non sono stati ricontrollati da `originality-check`. Le slide hanno molti esempi canonici (Break, covering condition, ponte, lock A/B, worked examples): usare ambientazioni e dati propri.
- Distrattori "stesso valore in altra unità" (es. MB vs MiB) non sono intercettati dall'harness UAC-3: controllare a campione nei nuovi generatori.
- Domande della Fase 3 verificate con test e rilettura a campione, non ancora provate a mano nel browser.
- Teoria provata nel browser (ricerca, ancore, drawer con `Esc`, formulario assente in Simulazione); il pulsante «Teoria» nella revisione della Simulazione non è stato provato su una prova reale.
- Scheda 2.3: la slice CFS è descritta con e senza pesi perché la banca 2.3 (item 33) usa i pesi; i generatori usano la versione senza pesi.
- Simulazione: finestra di stampa reale non ancora provata nel browser (verificato solo il contenuto del fascicolo e le regole `@media print`).
- Fase 5 non provata nel browser: download reale di «Esporta backup» (verificato via modulo), offline delle nuove pagine, attesa reale di un giorno nel Ripasso (simulata spostando `due`), ☆ durante una Simulazione reale.
- Prontezza: i tentativi della Simulazione lasciati in bianco pesano come «non so» (0 punti) e abbassano la stima; valutare in Fase 6 se escluderli dalla stima.

## Note per la prossima sessione

- Digest dei materiali: `.local/esami-digest.md` (struttura, frequenze, convenzioni, trappole, mappa argomento → slide). Testi estratti in `.local/testi/`.
- Le slide sono in **inglese** e molto ricche di "Worked Examples / Exam Practice" (vedi digest): usarle per capire le tipologie, mai per copiare dati.
- La pagina del corso salvata (`Sistemi Operativi_2026_27_*.html` + `_files/`) è ignorata da git.
- Nuova lezione con banca: aggiungere il loader in `content/bank/index.ts`; alzare `CURRENT_PHASE` in `content/bank/bank.test.ts` e `src/generators/generators.test.ts` (UAC-9) e registrare la famiglia di generatori in `src/generators/index.ts` (file per famiglia, es. `memory.ts`).
- Utility per i generatori in `src/generators/util.ts` (`numericOptions`, `pickDistractors`, `fmt`, `mdTable`); harness comune UAC-3 in `generators.test.ts` (200 seed × 3 difficoltà, determinismo, `fromGenId`).
- Pagine: logica pura in `src/ui/training.ts`, `exam.ts`, `sprint.ts`; sessioni a domanda singola con `src/ui/components/Drill.tsx` (registra via `recordAnswers`, tastiera, teoria/guida, ☆), vista `QuestionView.tsx`; pagine pesanti con `lazyPage` in `App.tsx`. Il riepilogo Home (`HomeSummary`) è un chunk lazy: non importare generatori o banche da Home.
- Nuova collezione IndexedDB o chiave `so-*`: entra da sola nel backup; se ha un formato da validare, aggiungere il controllo in `VALUE_CHECK` di `src/storage/backup.ts`.
- Vite in dev: dopo modifiche a moduli di storage l'HMR può lasciare in pagina istanze vecchie (`getStore` in cache): ricaricare la pagina prima di provare dal browser.
- Listener di tastiera in componenti che si rimontano a ogni domanda: `useLayoutEffect` (con `useEffect` i tasti a raffica si perdono, soprattutto a pannello nascosto).
- Controllo a campione dei generatori: un test temporaneo che stampa `generate(kind, seed, d)` con `console.log` (poi cancellarlo) è il modo più rapido per rileggere stem e opzioni.
- Test UAC-13 usa una banca fittizia con tutte le aree (`src/engine/exam.test.ts`); `src/ui/exam.test.ts` verifica con i contenuti reali che tutte e 5 le aree rispettino le quote di `EXAM_QUOTAS` (30 seed); aggiornarlo quando entra la Parte 5.
- Guide: per cambiare i dati di un esempio, generare le righe delle tabelle con un test temporaneo che stampa l'output del motore, poi aggiornare insieme la guida e il suo `guide-*.test.ts` (i test confrontano righe intere delle tabelle).
- Nuova lezione (Parte 5): aggiungere `content/theory/<id>.md` (titolo `# Lez. X.Y — <titolo di topics.ts>`, riga `Rif.:`, ancora `errori-tipici`), `theoryRef` alla banca e, per ogni nuova tipologia generata, una guida in `GUIDES` e un default in `KIND_THEORY`: `content/theory/theory.test.ts` lo impone.
- I `.md` sono esclusi da Prettier (`.prettierignore`): il lint non li controlla.
- Banche 4.1–4.3 usano un formato compatto a righe (`ROWS`) convertito in `BankItem`; le altre l'oggetto esteso.
- Script Python in heredoc che scrivono stringhe TS: una sequenza backslash-n nel sorgente Python diventa un a capo vero e rompe il letterale; usare `chr(92)+'n'` o modificare con Edit.
- Listener globali di tastiera: leggere lo stato da un `useRef` aggiornato a ogni render (gli effetti Preact girano dopo il paint → closure vecchie). Focus: `setTimeout`, non `requestAnimationFrame` (fermo con il pannello browser nascosto).
- Anteprima: `.claude/launch.json` (`npm run dev` su porta 5173, base `/SistemiOperativi_Allenamento/`). `gcc` (MinGW) disponibile in locale ma senza `fork()`.

## Registro fasi

| Fase | Data | Commit | Note |
|---|---|---|---|
| Template base | — | — | Shell minimale compilabile, A11y AAA/DSA, PWA, CI, script `extract_pdfs.py`, workflow `/fase` e catalogo feature |
| Fase 0 — Bootstrap | 2026-12-03 | (vedi `git log`) | Estrazione PDF, digest, segnaposti, PRD/UAC/PIANO, tassonomia, router, agenti |
| Fase 1 — Motore quiz, Allenamento, Fondamenti e Scheduling | 2026-12-03 | `a6bf17f`…chiusura | 13 generatori, banca 1.1–2.3 (224 quesiti), scoring, Allenamento lazy; 205 test, bundle iniziale 13.3 KB gzip |
| Fase 2 — Simulazione d'esame e Memoria | 2026-12-03 | `b242e32`…chiusura | 10 generatori memoria, banca 2.4–2.7 (121 quesiti), motore e pagina Simulazione (ripresa, condivisa, stampa); 370 test, bundle iniziale 14.0 KB gzip |
| Fase 3 — Concorrenza e Persistenza | 2026-12-04 | `03ce3f3`…chiusura | Motori concorrenza/storage/FS, 13 generatori, banca 3.1–4.5b (326 quesiti, semafori POSIX), Simulazione su 5 aree con quote verificate; 525 test, bundle iniziale 14.0 KB gzip |
| Fase 4 — Teoria, Guide e Formulario | 2026-12-04 | `7afb409`…chiusura | 22 schede, 12 guide con numeri verificati, ricerca normalizzata, TheoryDrawer, `theoryRef` su tutta la banca, Formulario; 631 test, bundle iniziale 14.5 KB gzip |
| Fase 5 — Ripasso, Statistiche, Sprint, Preferiti | 2026-12-05 | `364161a`…`83f2168` | Leitner 4 box, `Drill` condiviso, Statistiche (prontezza, heatmap, storico, countdown), backup JSON atomico, Sprint, Preferiti, Home con riepilogo lazy; 661 test, bundle iniziale 15.1 KB gzip |
| Post-Fase 5 — Fix collaudo, README e CI Pages | 2026-12-05 | `e649f67` | Fix perdita carte Ripasso, «Abbandona» e conflitto link condiviso in Simulazione, salvataggio immediato prefs, fix DSA/stampa/tastiera/TheoryDrawer, `README.md`, `configure-pages@v5` |
| Post-Fase 5 (Fase 2) — Gestione dati, mobile, PWA PNG e note 2.4/2.5/sched2 | 2026-12-05 | (locale) | Reset progressi e cancellazione simulazioni in Statistiche, «Rimuovi questa carta» nel Ripasso, filtri mobile/«Azzera filtri», card Home complete, icone PNG PWA (`192/512/apple-touch`), `notes` 30/30 su `2-4.ts` e `2-5.ts`, fallback note specifiche in `sched2.ts` |
