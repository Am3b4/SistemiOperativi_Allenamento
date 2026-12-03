# Starter Kit — Sito di Allenamento per Materie Universitarie

Template riutilizzabile (Preact + TypeScript + Vite + PWA offline + CI GitHub Pages) progettato per creare rapidamente siti di preparazione agli esami universitari con grafica accessibile (WCAG AA/AAA, lettura DSA), nessuna dipendenza esterna pesante e workflow guidato per agenti AI.

## Avvio rapido (4 passi)

1. **Sposta o copia questa cartella** fuori da questo repository (es. `C:\code\UNI\SistemiOperativi`) e inizializza Git:
   ```bash
   git init -b main
   ```
2. **Inserisci i tuoi materiali nelle cartelle locali** (già ignorate da `.gitignore` e protette dal controllo copyright):
   - `Esami/` — PDF degli appelli d'esame (fonte principale per formato, tempi, convenzioni)
   - `Lezioni/` — slide o dispense delle lezioni
   - `Esercizi/` — fogli di esercizi o tutorati
   - `Libro/` — eventuale testo/materiale integrativo
3. **Compila [`MATERIA.md`](./MATERIA.md)** (circa 15 righe): nome materia, sigla (es. `SO`, `ALGO`, `PROB`), repo GitHub, modalità d'esame (es. *48 quiz a risposta multipla in 30 min* oppure *15 domande in 15 min + 2 esercizi in 2 ore*) ed eventuali moduli extra desiderati dal [catalogo delle feature](./docs/CATALOGO-FEATURE.md).
4. **Avvia il bootstrap con l'assistente AI**:
   > «Leggi `MATERIA.md` e segui `BOOTSTRAP.md` dall'inizio alla fine.»
   (Oppure usa il comando `/bootstrap` se il tuo client carica `.claude/skills/`.)

L'agente estrarrà il testo dei PDF in `.local/testi/` tramite `scripts/extract_pdfs.py`, analizzerà la struttura reale d'esame, ti proporrà le feature e il piano di sviluppo a fasi su misura, e dopo la tua conferma preparerà `PRD.md`, `UAC.md`, `PIANO.md`, `CLAUDE.md` e i segnaposto del repo. Da lì in poi lavorerai una fase per volta con `/fase` → `/handoff` → `/clear` (vedi [`PROMPT.md`](./PROMPT.md)).

## Struttura iniziale

```text
_template-materia/
├── MATERIA.md                 ← COMPILA QUESTO per prima cosa
├── BOOTSTRAP.md               ← Prompt automatico di Fase 0 (estrazione PDF + piano su misura)
├── PROMPT.md                  ← Protocollo operativo a fasi (/fase, /handoff)
├── CLAUDE.md                  ← Regole permanenti del repo (completato dal Bootstrap)
├── handoff.md                 ← Stato corrente e registro fasi
├── Esami/ Lezioni/ Esercizi/ Libro/   ← Metti qui i PDF (mai tracciati da git)
├── docs/
│   ├── CATALOGO-FEATURE.md    ← Archetipi d'esame e moduli opzionali installabili su richiesta
│   ├── DESIGN-SYSTEM.md       ← Token colori, WCAG AAA, DSA, layout responsive e stampa PDF
│   └── CONTENUTI.md           ← Convenzioni Markdown, originalità e link interni
├── scripts/
│   ├── extract_pdfs.py        ← Estrae testo e metadati dai PDF in .local/ (con --render opzionale)
│   ├── pwa-sw-plugin.mjs      ← Generatore Service Worker offline
│   ├── check-copyright.mjs    ← Blocca git se rileva PDF o cartelle vietate tracciate
│   ├── check-bundle-size.mjs  ← Verifica bundle iniziale < 300 KB gzip e zero URL esterni
│   └── contrast.test.mjs      ← Test automatici WCAG AA/AAA e stampa nero su bianco
└── src/                       ← Shell UI minima già compilabile (tema, A11y AAA/DSA, router, PWA, IndexedDB KV)
```

## Nota su `node_modules`
Dopo aver spostato la cartella in un nuovo progetto, esegui:
```bash
npm install
npm test
npm run lint
npm run build
```
