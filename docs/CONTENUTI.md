# Convenzioni sui contenuti (Markdown, Test e Originalità)

## 1. Formato delle schede Markdown (`src/ui/markdown.ts`)

- Sintassi **GitHub Flavored Markdown (GFM)** parsata da `marked` in modo sicuro (HTML arbitrario escapato, solo `<sup>`, `<sub>`, `<kbd>`, `<br>` ammessi).
- **Ancore stabili nei titoli**: usa `{#slug-minuscolo}` alla fine delle intestazioni `##` o `###`:
  ```markdown
  ## Scheduling della CPU {#scheduling-cpu}
  ```
  Il parser genera `<h2 id="scheduling-cpu" tabindex="-1">...</h2>`, compatibile col router a hash `#/teoria/<scheda>/<ancora>` (non usare mai `href="#ancora"` nudo nei link interni!).
- **Link sicuri**: consentiti solo percorsi `#/...`, `/...` o `https://`.
- **Tabelle**: automaticamente avvolte in `<div class="scroll-x">` per scorrere orizzontalmente su smartphone senza rompere il layout.

## 2. Notazione matematica senza dipendenze pesanti

- Quando la materia ha poca matematica (SO, Algo) o formule gestibili in testo ricco:
  - Preferisci simboli Unicode (`≤`, `≥`, `≠`, `≈`, `∈`, `∉`, `∪`, `∩`, `∑`, `∏`, `√`, `∞`, `→`, `⇒`, `Θ`, `Ω`, `·`) e tag `<sup>`/`<sub>` (es. `O(n log<sub>2</sub> n)`, `P(A ∩ B)`, `X ~ Binomiale(n, p)`).
  - Usa `<kbd>` per tasti/comandi e backtick `` `...` `` per codice/complessità/identificatori.
- Solo se il piano di `BOOTSTRAP.md` rileva formule complesse frequenti (integrali doppi, matrici grandi, frazioni annidate), valuta l'aggiunta opzionale di KaTeX in bundle lazy separato.

## 3. Regole ferree su Copyright e Originalità

1. Nessun file di `Esami/`, `Lezioni/`, `Esercizi/`, `Libro/`, `Pagine/`, `.local/` o `*.pdf` va mai tracciato (`npm run check:copyright` blocca la CI).
2. Non copiare enunciati, domande testuali, esempi svolti o dati numerici dai materiali del corso: riformula sempre in parole tue con nuovi dati e scenari originali.
3. I riferimenti ai materiali sono solo citazioni brevi (es. `Rif.: Slide Lez. 7`, `Tipologia Appello 02/2025`).
4. Tutte le risposte numeriche o logiche nei contenuti vanno verificate da un test Vitest o da un modulo in `src/engine/`.

## 4. Banca di teoria e generatori (`content/bank/`, `src/generators/`)

- Un file per lezione: `content/bank/<lezione con '-'>.ts` (es. `2-2.ts`, `4-5b.ts`) che esporta `BANK: BankItem[]`, caricato in modo lazy da `content/bank/index.ts`. Id `b:<lezione>:<nnn>` stabili e mai riusati; `kind` di teoria della stessa lezione (`content/kinds.ts`).
- Distrattori plausibili da misconcezioni tipiche, con `notes` che spiegano l'errore. La risposta non deve essere l'opzione strettamente più lunga in oltre il 40% degli item di una lezione (controllato da `content/bank/bank.test.ts`).
- «Tutte/Nessuna delle precedenti» solo con `fixedOrder` (+ `answerPos`, default ultima posizione).
- Snippet C con output atteso (`c.output`): programmi completi e deterministici su una riga, verificati compilandoli con `gcc` in `content/bank/c-output.node.test.ts`.
- Esercizi numerici: solo nei generatori (`gen:<kind>:<seed>:<difficoltà>`), con convenzioni e spareggi sempre dichiarati nello stem.

## 5. Schede di teoria e guide (`content/theory/`, Fase 4)

- **Scheda** = una per lezione: `content/theory/<lezione con '-'>.md` (es. `2-2.md`, `4-5b.md`). Id scheda = nome file senza `.md`. Prima riga `# Lez. X.Y — Titolo`, poi una riga `Rif.: Lez. X.Y`. Sezioni `## Titolo {#ancora}` e `### Titolo {#ancora}`: ancore kebab-case, uniche nel file, **stabili** (statistiche e `theoryRef` le usano). Sintesi originale (definizioni, tabelle di confronto, convenzioni d'esame, errori tipici), mai traduzione delle slide; esempi con ambientazioni e dati propri.
- **`theoryRef`** dei quesiti: `'<scheda>#<ancora>'` (es. `'2-2#metriche'`) → rotta `#/teoria/2-2/metriche`. Tutta la banca ha `theoryRef`; i generati usano il default per tipologia di `content/theory/index.ts` (`KIND_THEORY`). Il test UAC-11 verifica che scheda e ancora esistano.
- **Guida «da zero»** = una per famiglia di generatori: `content/theory/guida.<id>.md` → rotta `#/guide/<id>`. Struttura: `# Guida: …`, `## Quando serve {#quando}`, una sezione per tipologia generata con ancora = id tipologia con `-` al posto di `.` (es. `## Round Robin {#sched-rr}`) contenente procedura passo-passo, esempio svolto ed errori tipici. Le convenzioni coincidono con quelle dichiarate negli stem dei generatori.
- **Numeri degli esempi delle guide**: calcolati dai motori di `src/engine/` in un test `content/theory/guide-<gruppo>.test.ts` che importa la guida con `?raw` e verifica che il testo contenga i valori calcolati (`expect(md).toContain(...)`).
- Link interni solo a rotte hash: `[…](#/teoria/2-2/metriche)`, `[…](#/guide/scheduling/sched-rr)`.
