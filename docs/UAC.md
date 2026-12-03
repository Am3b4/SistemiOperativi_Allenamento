# UAC — Criteri di accettazione

Ogni criterio deve essere verificabile da test automatico (`T`), da comando (`C`) o da controllo manuale nel browser (`M`).

## Motore, punteggio, generatori

| ID | Criterio | Verifica |
|---|---|---|
| UAC-1 | `score(C, E)` restituisce S = 2·C − E; `grade(S, T)` restituisce `INS` per S < T, 18 per S = T, 24 per S = 96; T = 42 di default; i 10 esempi della tabella ufficiale (S = 42) danno 18 | T |
| UAC-2 | `buildQuestion(item, seed)` produce 4 opzioni distinte, `correct` punta sempre alla risposta, stesso seed ⇒ stesso ordine, `fixedOrder` rispettato | T |
| UAC-3 | Ogni generatore, su ≥ 200 seed per difficoltà: 4 opzioni distinte, risposta uguale al valore calcolato dal motore, nessun `NaN`/`Infinity`, stem e spiegazione non vuoti, determinismo per seed | T |
| UAC-4 | I motori di scheduling riproducono le convenzioni del corso (attesa con arrivi e I/O, coda RR) su casi di riferimento **originali** calcolati indipendentemente nei test (tabelle di Gantt attese) | T |
| UAC-5 | I motori di memoria (paging, EMAT/EAT, multi-level, rimpiazzo FIFO/LRU/OPT/Clock, Belady) superano casi di riferimento e proprietà (es. OPT ≤ LRU e OPT ≤ FIFO in numero di fault) | T |
| UAC-6 | I motori di concorrenza e persistenza (Banchiere, semafori, fork, disco, inode, I/O del file system) superano casi di riferimento e proprietà (es. ogni algoritmo del disco serve ogni richiesta esattamente una volta; la sequenza sicura del Banchiere è davvero eseguibile) | T |
| UAC-7 | `src/engine/` e `src/generators/` non importano Preact, DOM o storage (regola ESLint attiva) | C |

## Contenuti

| ID | Criterio | Verifica |
|---|---|---|
| UAC-8 | Ogni `BankItem` ha id univoco, `kind` esistente in `content/kinds.ts`, 3 distrattori distinti tra loro e dalla risposta, spiegazione non vuota | T |
| UAC-9 | Ogni lezione 1.1–4.5 ha ≥ 25 quesiti di teoria; ogni tipologia `G` ha un generatore registrato | T |
| UAC-10 | `originality-check` riporta OK per tutti i nuovi file di contenuto della fase | subagent |
| UAC-11 | Ogni `theoryRef` punta a una scheda e un'ancora esistenti | T |

## Allenamento e Simulazione

| ID | Criterio | Verifica |
|---|---|---|
| UAC-12 | Allenamento: filtro lezione/tipologia/difficoltà/teoria-esercizi, correzione immediata con spiegazione, «Nuovi dati» rigenera il quesito con seed diverso; tasti `1–4`/`A–D` e `Invio` | M + T (filtri) |
| UAC-13 | Simulazione: 48 domande, composizione per area entro le quote di `content/exam.ts`, nessun duplicato, ≤ 2 quesiti per tipologia `G` | T |
| UAC-14 | Timer da 30' (o con extra DSA); a scadenza consegna automatica; ricaricando la pagina la prova riprende con risposte e tempo residuo corretti | T (stato) + M |
| UAC-15 | Tabellone 1..48 con stati risposta/da rivedere/vuota navigabile da tastiera; `Alt+←/→` cambia domanda | M |
| UAC-16 | Revisione: S, voto, esito, C/E/B, filtro «solo errori», punteggio per area | T (calcoli) + M |
| UAC-17 | `#/simulazione/condivisa/<seed>` produce la stessa identica prova su due browser diversi (stesso elenco id e ordine opzioni) | T |
| UAC-18 | Stampa: fascicolo leggibile nero su bianco, con/senza soluzioni, senza header/nav | M |

## Moduli di studio

| ID | Criterio | Verifica |
|---|---|---|
| UAC-19 | Teoria: schede per lezione con ancore stabili, ricerca full-text che trova termini con/senza accenti, `TheoryDrawer` apribile dal quesito e chiudibile con `Esc` | T (ricerca) + M |
| UAC-20 | Guide: una guida per ogni famiglia di generatori, con esempio i cui numeri sono verificati da test | T + M |
| UAC-21 | Formulario disponibile in Allenamento/Teoria e **non** in Simulazione in corso | T + M |
| UAC-22 | Leitner: errata → box 1; corretta → box successivo; intervalli 1/3/7/14 giorni; i generati vengono riproposti con la stessa tipologia | T |
| UAC-23 | Statistiche: accuratezza per lezione/tipologia, prontezza = S medio stimato vs T, heatmap ultimi 120 giorni, countdown alla data d'appello impostata | T (calcoli) + M |
| UAC-24 | Backup JSON: export → import ripristina identico lo stato; file malformato o di versione ignota rifiutato con messaggio chiaro senza perdere dati | T |
| UAC-25 | Sprint: 10 domande sulle 3 tipologie più deboli (≥ 5 tentativi), fallback a tipologie casuali se non ci sono dati | T |
| UAC-26 | Preferiti: aggiunta/rimozione da qualsiasi quesito, persistenza, allenamento sui soli preferiti | T + M |

## Vincoli tecnici

| ID | Criterio | Verifica |
|---|---|---|
| UAC-27 | `npm run check:copyright` verde: nessun PDF, cartella del corso, pagina salvata o `.local/` tracciata | C |
| UAC-28 | `npm run check:size`: bundle iniziale < 300 KB gzip, zero URL esterni; banche di contenuti caricate lazy | C |
| UAC-29 | Offline: dopo il primo caricamento il sito funziona senza rete (Service Worker) | M |
| UAC-30 | Accessibilità: navigazione completa da tastiera, focus visibile, `aria-live` per esito risposta e timer (annunci a 5' e 1'), contrasto verificato da `scripts/contrast.test.mjs` | T + M |
| UAC-31 | `npm run lint`, `npm test`, `npm run build` verdi a ogni chiusura di fase | C |
