# Allenamento Sistemi Operativi

[![Build & Deploy](https://github.com/Am3b4/SistemiOperativi_Allenamento/actions/workflows/deploy.yml/badge.svg)](https://github.com/Am3b4/SistemiOperativi_Allenamento/actions/workflows/deploy.yml)
[![License: MIT](https://img.shields.io/badge/Licenza-MIT-1f5fa8.svg)](./LICENSE)

Applicazione web statica (SPA / PWA offline) per prepararsi alla prova scritta di **Sistemi Operativi** (L-31 Informatica, a.a. 2026/27) con banca di teoria originale, generatori parametrici di esercizi verificati da codice, simulazione cronometrata nel formato d'esame, guide passo-passo e ripasso spaziato.

> **Nota**: progetto di studio **non ufficiale**. Tutti i quesiti, le schede di teoria e le guide sono originali, i valori numerici sono calcolati e verificati da test automatici sui motori di simulazione e nessun materiale coperto da copyright viene redistribuito.

👉 **Apri l'app online:** [https://am3b4.github.io/SistemiOperativi_Allenamento/](https://am3b4.github.io/SistemiOperativi_Allenamento/)

---

## Funzionalità principali

### 1. Allenamento mirato e Sprint lampo
- **Copertura Parti 1–5 (24 lezioni, `1.1`–`5.2`)**: Architettura e C, Processi e scheduling (base e avanzato), Virtualizzazione della memoria, Concorrenza, Persistenza/File System e Argomenti avanzati (sicurezza, SO mobili). La Parte 5 si trova in Allenamento, Ripasso, Sprint e Teoria, ma **non** nella Simulazione.
- **783 quesiti di teoria** in banca statica (caricata *lazy* per lezione) + **41 generatori parametrici** deterministici (`gen:<kind>:<seed>:<difficoltà>`) con 5 opzioni e distrattori costruiti dagli errori tipici.
- **Filtri combinabili**: Lezione → Tipologia (multi-selezione), difficoltà (`1–3`) e Solo teoria / Solo esercizi; correzione immediata con spiegazione passo-passo, note per distrattore, **Mostra soluzione**, **Nuovi dati** per i generati, **☆ Preferito** e controllo rapido da tastiera (`1–5` / `A–E`, `Invio`).
- **Sprint lampo (`#/allenamento/sprint`)**: sessione rapida da 10 domande sulle 3 tipologie più deboli (minimo 5 risposte, con ripiego casuale se i dati non bastano).

### 2. Simulazione d'esame cronometrata
- **Formato della simulazione del corso**: **48 domande** a 5 opzioni (A–E) in **50 minuti**, in 4 sezioni da 12 (Fondamenti, Virtualizzazione, Persistenza, Concorrenza). Quasi tutta teoria, con 6–10 calcoli brevi: gli esercizi lunghi restano in Allenamento. Punteggio `+2 / 0 / −1` (`S = 2·C − E`), voto `18 + 6·(S − T)/(96 − T)` (max `24`) con soglia `T` configurabile (default `42`).
- **Modalità DSA**: tempo extra percentuale configurabile (default `+30%`) oppure prova ridotta a `36` domande (9 per sezione) con punteggio riproporzionato su `96`.
- **Continuità e controllo**: salvataggio continuo in IndexedDB con ripresa dopo chiusura della pagina (il tempo continua a scorrere), tabellone `1..48` navigabile da tastiera (`Alt+←/→`), segnalazione **«da rivedere»** e pulsante **Abbandona** (con conferma) per annullare senza registrare tentativi.
- **Condivisione deterministica e stampa**: link condivisibile `#/simulazione/condivisa/<seed>` per svolgere la stessa identica prova in gruppo, revisione post-consegna con filtro «solo errori» e punteggio per area, e stampa fascicolo PDF (`@media print`, nero su bianco) con o senza soluzioni.

### 3. Teoria, 12 Guide «da zero» e Formulario
- **24 schede di sintesi** (una per lezione) con convenzioni d'esame, errori tipici e ancore stabili.
- **12 guide «da zero»** per tutte le famiglie di generatori (CPU, cache, indirizzi e puntatori, `fork()`, scheduling base e avanzato, allocazione, paging, TLB/EAT, rimpiazzo, concorrenza, deadlock, disco/SSD, file system), ognuna con esempio svolto i cui numeri sono verificati da test automatici sui motori.
- **Ricerca full-text istantanea** normalizzata (trova termini con o senza accenti e maiuscole), pannello laterale **`TheoryDrawer`** apribile da qualsiasi quesito senza perdere la sessione e **Formulario** rapido nell'header (disabilitato automaticamente durante una Simulazione in corso).

### 4. Ripasso spaziato, Statistiche, Preferiti, PWA e Accessibilità
- **Ripasso Leitner a 4 box (`1 → 3 → 7 → 14` giorni)**: errori e domande viste con «Mostra soluzione» entrano nel box 1; gli esercizi generati tornano nella stessa tipologia con dati nuovi.
- **Statistiche e Backup JSON**: stima di **prontezza d'esame** (`S` atteso vs soglia `T`), accuratezza e tempo medio per lezione e tipologia, storico simulazioni con eliminazione singola, **heatmap degli ultimi 120 giorni**, **countdown** alla data d'appello, promemoria backup (> 14 giorni), banner in Home per simulazione in corso, reset selettivo e export/import completo in JSON con validazione e ripristino atomico.
- **Preferiti (`#/preferiti`)**: salvataggio locale di qualsiasi quesito (i generati conservano il seed e tornano identici) con sessione di allenamento dedicata.
- **PWA Offline & Accessibilità avanzata**: Service Worker generato al build per l'uso offline su `/SistemiOperativi_Allenamento/`, tema **Sistema / Chiaro / Scuro** (WCAG AA), pannello **Accessibilità** (scala testo `100% / 112% / 125%`, **Alto contrasto WCAG AAA ≥ 7:1**, **Lettura facilitata DSA**, supporto `prefers-contrast: more`, `forced-colors` e `prefers-reduced-motion`), annunci `aria-live` per esiti e timer e legenda scorciatoie (`?`).

---

## Architettura del progetto

I motori di calcolo e i generatori sono scritti in **TypeScript puro** (zero dipendenze da DOM, Preact o storage — vincolo verificato in CI da ESLint).

```text
Sistemi/
├── content/
│   ├── bank/           # Banca di teoria per lezione (783 quesiti, caricamento lazy)
│   ├── theory/         # 24 schede di teoria + 12 guide «da zero» + formulario (.md + test)
│   ├── exam.ts         # Parametri d'esame, sezioni, quote per area e default DSA
│   ├── kinds.ts        # Catalogo tipologie di quesito (T / G)
│   └── topics.ts       # Tassonomia stabile lezioni / argomenti
├── src/
│   ├── engine/         # Motori puri: scoring, question, exam, scheduling, sched-advanced,
│   │                   # memory, tlb, replacement, concurrency, storage-dev, filesystem,
│   │                   # fork, cache, pointers, textsearch, rng
│   ├── generators/     # 41 generatori parametrici per (seed, difficulty) + test UAC-3
│   ├── storage/        # Persistenza locale IndexedDB (kv, attempts, review, stats, backup)
│   └── ui/             # Preact SPA con code splitting per rotta, temi, A11y e PWA
├── scripts/            # Plugin SW offline, verifica bundle size, copyright e contrasto WCAG
└── LICENSE             # Licenza MIT
```

Il caricamento *lazy* di pagine, banche di teoria, schede Markdown e finestre di dialogo mantiene il **bundle iniziale a ~19 KB gzip** (limite CI: `300 KB`).

---

## Convenzioni dei contenuti

- **Semafori**: semantica **POSIX** (valore mai negativo) in tutti i quesiti; il modello di Dijkstra con valori negativi compare solo se la domanda lo nomina.
- **Quesiti**: 1 risposta corretta e 4 distrattori, ciascuno con una nota che spiega l'errore.

---

## Sviluppo locale e comandi

Requisiti: **Node.js 20+** e **npm**.

```bash
# Installa le dipendenze
npm install

# Avvia il server di sviluppo (base /SistemiOperativi_Allenamento/)
npm run dev

# Build di produzione (tsc --noEmit + vite build + generazione dist/sw.js)
npm run build

# Anteprima locale della build di produzione (utile per testare il Service Worker offline)
npm run preview
```

### Controlli di qualità

| Comando | Descrizione |
|---|---|
| `npm test` | Esegue l'intera suite Vitest (motori, generatori, banca, teoria, guide, storage, contrasto WCAG, plugin SW) |
| `npm run lint` | Controllo statico ESLint (incluso isolamento motori puri) + verifica formattazione Prettier |
| `npm run format` | Formatta automaticamente i file con Prettier (line ending `LF`) |
| `npm run check:copyright` | Verifica assenza di PDF, asset binari o cartelle locali del corso tracciati da git |
| `npm run check:size` | Verifica peso del bundle iniziale (< 300 KB gzip) e assenza di URL esterni |

---

## Sicurezza, Privacy e Licenza

- **Zero telemetria e zero richieste di rete esterne**: tutti i dati restano esclusivamente nel browser dell'utente (IndexedDB `allenamento-so` e `localStorage` con prefisso `so-`), protetti da `Content-Security-Policy` restrittiva e validazione rigorosa degli import JSON.
- **Licenza**: codice sorgente distribuito sotto [Licenza MIT](./LICENSE).
