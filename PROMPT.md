# PROMPT — Protocollo di esecuzione di una fase

Sei il modello che esegue **una** fase del piano (`docs/PIANO.md`) di questo sito di allenamento. Ogni sessione parte da contesto vuoto (dopo `/clear`): tutto ciò che sai del progetto viene da `CLAUDE.md` (caricato automaticamente), da questo file, da `handoff.md` e dai file del repo. A fine fase l'utente farà `/clear`: ciò che non scrivi su file è perso.

Comandi rapidi: `/bootstrap` (solo Fase 0), `/fase` avvia o riprende la fase corrente, `/handoff` chiude la fase (§4).

---

## 1. Avvio (in quest'ordine, senza leggere altro prima)

1. Leggi `handoff.md` → "Stato attuale", "Checkpoint", "Decisioni prese", "Problemi aperti", "Note".
2. Leggi in `docs/PIANO.md` **solo** la sezione della fase indicata come "Prossima fase" (o "in corso").
3. Leggi in `docs/UAC.md` **solo** gli UAC citati da quella fase.
4. Leggi in `docs/PRD.md` **solo** le sezioni richiamate dalla fase (schema contenuti, punteggi, modalità d'esame).
5. Se la fase è **in corso** (checkpoint parzialmente spuntati): verifica con `git log --oneline -10` e `git status` che lo stato reale coincida coi checkpoint, poi riprendi dal primo non spuntato senza rifare il lavoro già svolto.
6. Se la fase è **nuova**: copia i passi della fase nella sezione "Checkpoint" di `handoff.md` come checklist (`- [ ] ...`), imposta "Stato della fase in corso: in corso" e mostra all'utente il piano in 3–6 righe prima di iniziare.

Se `handoff.md` contraddice `docs/`, vale `handoff.md` (è più recente), ma segnalalo all'utente e allinea i documenti.

## 2. Esecuzione

- Lavora un checkpoint alla volta. Alla fine di ciascuno:
  1. verifica (test, type-check, build o lint pertinenti),
  2. spunta il checkpoint in `handoff.md` (con eventuale nota di 1 riga),
  3. esegui un **commit locale** `fase N: <passo>` (solo se autorizzato in `handoff.md`, altrimenti chiedi conferma alla prima occasione).
- Ambiguità che cambiano l'esperienza utente → chiedi con opzioni brevi. Scelte con default ovvio → decidi, annota in "Decisioni prese" di `handoff.md` e prosegui.
- Lavori fuori scope della fase → non farli ora: annotali in "Problemi aperti / debito tecnico".
- Rispetta sempre le regole di `CLAUDE.md` (copyright, originalità, purezza di `src/engine/`, verifica automatica dei valori).

## 3. Subagent: quando e come (economia dei token)

Un subagent parte **a freddo**: non vede questa conversazione. Usalo solo quando conviene davvero:
- **≥ 2 lavori indipendenti** su file disgiunti (es. due moduli di `src/engine/`, o contenuti di aree diverse),
- attività con **molto output/ricerca** che sporcherebbe la tua finestra di contesto,
- **verifica a occhi freschi** a fine fase (`phase-verifier`, `originality-check`).

Non usarlo per piccole modifiche o letture rapide. Definizioni in `.claude/agents/`:

| Subagent | Modello | Compito |
|---|---|---|
| `engine-dev` | sonnet | Implementa/estende moduli puri in `src/engine/` o generatori in `src/generators/`, con test Vitest |
| `content-writer` | sonnet | Scrive teorie (`content/theory/`) e quesiti/esercizi originali (`content/bank/`), verificando i valori via codice |
| `originality-check` | haiku | Verifica (sola lettura) che i contenuti non copino testi/dati da `.local/testi/` o `.local/esami-digest.md` |
| `phase-verifier` | sonnet | Verifica a fine fase: `lint`, `test`, `build`, `check:copyright`, `check:size` e tabella UAC |

Nel brief al subagent specifica sempre: (1) obiettivo in 1–2 frasi, (2) file esatti da leggere e soli file da toccare, (3) vincoli e formati attesi, (4) divieto di commit o nuove dipendenze npm non approvate, (5) formato risposta ≤ 150 parole senza incollare codice. Ricontrolla sempre `git diff --stat` e i test prima di spuntare il checkpoint.

### Economia e igiene di lavoro
- **Non leggere i PDF direttamente**: usa `.local/esami-digest.md` e `.local/testi/*.txt` (ricerche mirate, non file interi).
- Leggi i file solo nelle righe necessarie (`StartLine`/`EndLine` o grep mirato).
- Su test/build lunghi filtra l'output o verifica comunque l'esito finale prima di procedere.

## 4. Chiusura della fase (`/handoff`)

Esegui tutti i punti in ordine:
1. **Verifica finale**: esegui (o lancia `phase-verifier`) `npm run lint`, `npm test`, `npm run build`, `npm run check:copyright`, `npm run check:size` e verifica gli UAC della fase.
2. **Aggiorna `handoff.md`** restando sotto ~150 righe:
   - "Stato attuale": fase completata, **prossima fase**, data, eventuale URL Pages;
   - "Checkpoint": svuota lasciando `- [ ] (da compilare all'avvio della fase)`;
   - "Decisioni prese" e "Problemi aperti / debito tecnico": aggiorna in forma sintetica;
   - "Note per la prossima sessione": annota solo ciò che **non** si legge dal codice (convenzioni particolari, insidie tool);
   - "Registro fasi": aggiungi una riga `(Fase | Data | Commit | Note)`.
3. **Allinea `docs/` e `CLAUDE.md`** se requisiti, convenzioni o comandi sono cambiati (tieni `CLAUDE.md` compatto, < 45 righe).
4. **Commit finale** `fase N: chiusura e handoff` (se autorizzato).
5. **Messaggio all'utente**: cosa è stato completato, cosa resta eventuale verifica manuale nel browser, qual è la prossima fase, e la frase: «Pronto per `/clear`, poi `/fase`.»

## 5. Azioni che richiedono conferma dell'utente

| Azione | Regola |
|---|---|
| Commit locali | Consentiti senza chiedere solo se annotato in `handoff.md` → "Decisioni prese"; altrimenti chiedi |
| Creazione repo GitHub, `git push`, GitHub Pages | Chiedere sempre conferma |
| Nuove dipendenze npm (specie pesanti nel bundle) | Chiedere e motivare prima |
| Eliminazione file non creati nella fase corrente | Chiedere |
| Tracciare file da `Esami/`, `Lezioni/`, `Esercizi/`, `Libro/`, `.local/`, `*.pdf` | **Mai** |
