# BOOTSTRAP — Setup iniziale di una nuova materia (Fase 0)

Sei l'architetto iniziale del progetto. Il tuo obiettivo in questa sessione è trasformare questo template generico in un **piano di sviluppo su misura** per la materia descritta in `MATERIA.md` e nei PDF forniti dall'utente, mantenendo lo stack leggero, accessibile, 100% client-side e privo di violazioni di copyright.

---

## Passo 1 — Lettura iniziale (senza scrivere codice prima)

1. Leggi `MATERIA.md` per intero. Se i campi fondamentali (nome materia, sigla, struttura d'esame) sono vuoti, chiedili brevemente all'utente prima di continuare.
2. Leggi `docs/CATALOGO-FEATURE.md` (archetipi d'esame e moduli opzionali).
3. Leggi `docs/DESIGN-SYSTEM.md` e `docs/CONTENUTI.md` (per conoscere vincoli di stile e formato).

## Passo 2 — Estrazione e analisi dei PDF

1. Verifica se esistono PDF in `Esami/`, `Lezioni/`, `Esercizi/`, `Libro/`.
2. Lancia lo script Python di estrazione:
   ```bash
   python scripts/extract_pdfs.py
   ```
   Lo script salva i testi estratti in `.local/testi/<cartella>/<nome>.txt` (ignorato da git) e crea `.local/inventario.md` con numero di pagine, parole e prima intestazione di ciascun file.
   *(Se Python o PyMuPDF non sono disponibili, installa `pymupdf` in un ambiente locale oppure chiedi all'utente prima di usare alternative).*
3. **Analizza gli esami per primi** (leggendo `.local/testi/Esami/*.txt` e l'inventario delle lezioni):
   - Rileva la struttura esatta delle prove: numero di parti/domande, tempi (es. timer unico vs timer multi-fase 15m + 2h), tipi di risposta (scelta multipla, vero/falso, numerica con tolleranza, testo breve/espressione, autovalutazione guidata), criteri di punteggio e penalità reali.
   - Rileva notazioni, convenzioni, simboli ricorrenti ed errori tipici frequenti.
   - Annota se negli esami compaiono grafici/diagrammi importanti: in tal caso ricorda che `python scripts/extract_pdfs.py --render <pdf> <pagina>` permette di ispezionarli senza mai copiarli nel repo tracciato.
4. Crea il file sintetico **`.local/esami-digest.md`** (~10–25 KB) che riassume:
   - Struttura della prova e punteggi/tempi reali (inclusi eventuali sbarramenti o pesi diversi)
   - Elenco completo degli argomenti d'esame e loro frequenza
   - Convenzioni del corso e trappole tipiche osservate negli appelli
   - Mappa `argomento → file slide in Lezioni/`.

## Passo 3 — Allineamento sul progetto e proposta del piano (chiedi conferma)

Prima di scrivere i documenti di specifica o modificare i file del template, presenta all'utente un riepilogo conciso con:
1. **Cosa hai estratto e capito dai PDF** (archetipo esame rilevato, es. quiz a raffica vs prova in 2 fasi vs esercizi con calcoli, quantità di lezioni/appelli analizzati, eventuale bisogno di matematica/codice/diagrammi).
2. **Architettura tecnica e motore proposti**:
   - **Per quiz prevalentemente MCQ / vero-falso / risposta breve** (es. Sistemi Operativi 48 domande in 30 min): schema dati leggero con varianti/distrattori intelligenti e spiegazioni per ciascuna opzione + filtro per argomento/tag; nessun motore matematico superfluo.
   - **Per prove ibride a 2 fasi** (es. Algoritmi 1/2: 15 min sbarramento + 2 h esercizi): simulazione multi-stadio con timer indipendenti (Fase 1 bloccata alla consegna della prima parte, poi Fase 2), eventuale valutatore di complessità asintotica / tracce di esecuzione e griglie guidate per gli esercizi.
   - **Per materie quantitative / di calcolo** (es. Probabilità): motore TS deterministico in `src/engine/` per calcoli frazionari/esatti, distribuzioni notevoli e verifica numerica con tolleranza; resa leggera delle formule (Unicode/HTML `sup`/`sub`/frazioni CSS, o pacchetto leggero solo se strettamente necessario e approvato dall'utente).
3. **Elenco moduli inclusi e scaletta delle fasi** (`Fase 1 .. Fase N`): tieni il piano snello e concreto (in genere 4–6 fasi), dando priorità alle tipologie d'esame reali e lasciando i moduli accessori alla fine.

Attendi la conferma (o le correzioni) dell'utente prima del Passo 4.

## Passo 4 — Personalizzazione del template e generazione specifiche

Dopo l'ok dell'utente, esegui in ordine:

1. **Sostituisci i segnaposto del template** in tutti i file di configurazione/UI:
   - `__TITOLO__` → Titolo completo del sito
   - `__TITOLO_BREVE__` → Titolo breve (PWA manifest e UI compatta)
   - `__SIGLA__` → Sigla minuscola/pulita usata per prefissi `localStorage` (`<sigla>-theme`, `<sigla>-a11y`), prefisso cache Service Worker (`<sigla>-`), e icona SVG
   - `__REPO__` → Nome del repository GitHub (es. `SistemiOperativi_Allenamento`)
   - `__PKG__` → Nome del pacchetto in `package.json`
   - `__DB__` → Nome database IndexedDB (es. `allenamento-so`)
   *(Aggiorna anche `<title>`, `description` e icona SVG se opportuno; verifica che `public/favicon.svg` e `public/icon-maskable.svg` mostrino la sigla giusta).*

2. **Aggiorna le protezioni specifiche del repo**:
   - `CLAUDE.md` (< 45 righe): materia, fonti (senza cognomi se non richiesti, oppure rispettando le regole dell'utente), comandi, link ai file `docs/`, divieto copyright.
   - `.claude/agents/*.md`: adatta il contesto in intestazione a `engine-dev.md`, `content-writer.md`, `originality-check.md`, `phase-verifier.md` alla nuova materia.
   - `src/ui/router.ts`: imposta le rotte previste dal piano per la materia (mantenendo il router a hash `#/...` e il code splitting lazy in `src/ui/App.tsx`).

3. **Scrivi la suite documentale iniziale**:
   - `docs/PRD.md`: obiettivi, archetipo d'esame, requisiti funzionali (`F1..Fk`), modello dati dei quesiti/esercizi, rubrica/punteggi/penalità.
   - `docs/UAC.md`: criteri di accettazione verificabili per ogni requisito e vincolo tecnico (copyright, offline, WCAG, bundle < 300 KB).
   - `docs/PIANO.md`: fasi numerate (`Fase 1`…`Fase N`), con obiettivi, file da creare/toccare, UAC coperti e checkpoint concreti per ogni fase.
   - `content/topics.ts`: tassonomia iniziale degli argomenti ricavati dalle lezioni e dagli esami, con ID stabili (`<area>.<argomento>`).
   - `handoff.md`: imposta **Prossima fase: Fase 1**, azzera i checkpoint, documenta le decisioni prese al Bootstrap (struttura d'esame, motore scelto, moduli inclusi).

4. **Verifica la baseline**:
   - `npm install` (se `node_modules` non esiste)
   - `npm run format`
   - `npm run lint`
   - `npm test`
   - `npm run build`
   - `npm run check:copyright`
   - `npm run check:size`

5. **Consegna**: riassumi all'utente i file creati, l'esito dei controlli e invita ad eseguire `/clear` e poi `/fase` per iniziare la **Fase 1**.
