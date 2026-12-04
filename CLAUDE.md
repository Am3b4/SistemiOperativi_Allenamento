# Allenamento Sistemi Operativi

Sito statico / PWA offline (GitHub Pages, repo `SistemiOperativi_Allenamento`) per prepararsi allo scritto di **Sistemi Operativi** (L-31 Informatica, a.a. 2026/27). Interfaccia e contenuti in **italiano**.

- Esame: 48 domande a scelta multipla (A–D) in 30', +2 / 0 / −1, voto `18 + 6·(S−T)/(96−T)` (max 24, T configurabile, default 42). Archetipo `quiz-raffica` + generatori parametrici MCQ.
- Specifiche: `docs/PRD.md` (requisiti, schema quesiti, punteggi), `docs/UAC.md` (criteri di accettazione), `docs/PIANO.md` (fasi), `docs/CATALOGO-FEATURE.md` (moduli).
- Formato contenuti: `docs/CONTENUTI.md` · Design system e A11y: `docs/DESIGN-SYSTEM.md`.
- Tassonomia: `content/topics.ts` (lezioni/argomenti) e `content/kinds.ts` (tipologie di quesito).
- Teoria: `content/theory/` (schede per lezione, `guida.<famiglia>.md`, `formulario.md`; registro e `KIND_THEORY` in `index.ts`).
- Workflow a fasi e subagent: `PROMPT.md` · Stato corrente: `handoff.md`.

## Regole permanenti (valide anche per i subagent)

1. **Copyright e originalità**: `Lezioni/`, `Libro/`, `Pagine/`, `Esami/`, `Esercizi/`, `.local/`, la pagina del corso salvata (`Sistemi Operativi_*`) e qualsiasi `*.pdf` non vanno **mai** tracciati da git né copiati nei file del repo. Quesiti, esercizi e schede di teoria devono avere testo, esempi e dati originali (cita solo il riferimento es. `"Lez. 2.5"`). Le slide sono in inglese: non tradurre letteralmente frasi o esempi.
2. **Fonti**: non ci sono appelli reali; formato e convenzioni vengono dalle regole ufficiali e dai fogli di esercizi, sintetizzati in `.local/esami-digest.md`. Le slide in `.local/testi/Lezioni/` supportano la teoria. Non citare cognomi nei testi pubblici.
3. **Verificabilità**: ogni valore numerico o risposta attesa va calcolato da codice testato (`src/engine/`, `src/generators/`, Vitest), mai a mano. Alcune chiavi dei fogli del corso sono errate: non fidarsene.
4. **Motori puri**: `src/engine/`, `src/generators/`, `src/figures/` restano TypeScript puro (zero import Preact, DOM o storage, controllato da ESLint).
5. **Non ridiscutere** le decisioni fissate in `handoff.md` → "Decisioni prese".

## Comandi

- `npm run dev` · `npm run lint` (`npm run format` sistema Prettier/LF) · `npm test` · `npm run build` · `npm run preview`
- `npm run check:copyright` · `npm run check:size` (dopo `build`, bundle iniziale < 300 KB gzip e zero URL esterni)
- `python scripts/extract_pdfs.py` rigenera `.local/testi/` (dopo aver aggiunto PDF, es. Parte 5).
- CI/CD: `.github/workflows/deploy.yml` pubblica su GitHub Pages ad ogni push su `main` se tutti i controlli sono verdi.
