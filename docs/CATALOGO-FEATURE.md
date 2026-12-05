# Catalogo modulare — Archetipi d'esame e Feature

Questo documento guida `BOOTSTRAP.md` nella progettazione del sito su misura per la materia. **Non tutto va sempre costruito**: scegli solo l'archetipo d'esame reale e i moduli che danno valore alla materia.

---

## 1. Archetipi d'esame (scegli in base agli appelli reali)

### Archetipo A — `quiz-raffica` (es. Sistemi Operativi: 48 domande multiple in 30 min)
- **Caratteristiche**: tante domande brevi a risposta multipla (o Vero/Falso / completamento rapido), ordine casuale delle domande e delle opzioni, penalità opzionale per risposte errate, ritmo veloce (~35–40 s a domanda).
- **Cosa serve nel motore (`src/engine/`)**:
  - Schema compatto del quesito (`id`, `topic`, `stem`, `options[]`, `correctIndex` o risposta, `explanation`, `distractorNotes` opzionale, `sourceRef`).
  - Calcolo punteggio configurabile (`+pos`, `-neg` per errata, `0` per bianca, scala su 30 / sufficienza).
  - Generatore di varianti o banca curata + mescolamento deterministico tramite `rng(seed)` (`src/engine/rng.ts`).
- **UX dedicata**:
  - Navigazione a tabellone numerato (`1..48`) con segnalino "risposta data / da rivedere".
  - Tastiera veloce (`1`–`4` per selezionare opzione, `Invio` o `Alt+→` per domanda successiva).
  - Filtro post-consegna: "Mostra solo errori", "Mostra tutte".

### Archetipo B — `multi-fase` (es. Algoritmi 1/2: 15 domande in 15 min + 2 esercizi in 2 ore)
- **Caratteristiche**: la prova d'esame è divisa in **2 stadi sequenziali** con timer indipendenti e consegna intermedia (spesso con sbarramento minimo nella Fase 1 prima di accedere alla Fase 2).
- **Cosa serve nel motore / sessione d'esame**:
  - Stato di sessione con fasi distinte (`phaseIndex`, `startedAt` separati per fase, consegna parziale che blocca la Fase 1 e avvia il timer della Fase 2).
  - Fase 1 = modulo quiz rapido (teoria, complessità, vero/falso); Fase 2 = esercizi complessi (pseudocodice, tabelle di programmazione dinamica/grafi, analisi asintotica con griglia guidata o autovalutazione a checklist).
- **UX dedicata**:
  - Avviso chiaro tra Fase 1 e Fase 2, calcolo esito sbarramento (se previsto dal corso) e voto complessivo finale.

### Archetipo C — `esercizi-parametrici` (es. Probabilità o Reti Logiche: 4–6 problemi da risolvere)
- **Caratteristiche**: problemi con dati numerici/simbolici diversi ad ogni tentativo, scomposizione in sottoparti (`a, b, c...`), tolleranza numerica o equivalenza simbolica/frazionaria, riconoscimento errori tipici.
- **Cosa serve nel motore**:
  - Generatori parametrici in `src/generators/` con seed deterministico (`gen:<id>:<diff>:<seed>`).
  - Correttore per sottoparte con tolleranza numerica (`abs(ans - expected) <= eps`), confronto frazioni/razionali esatti e diagnostica degli errori tipici.
  - Autovalutazione a rubrica per i passaggi dimostrativi o disegni liberi.

### Archetipo D — `ibrido`
Combinazione personalizzata dei precedenti (es. test rapido iniziale + problemi parametrici di calcolo).

---

## 2. Moduli riutilizzabili (da attivare solo se richiesti)

| Modulo | Quando conviene attivarlo | File tipici coinvolti |
|---|---|---|
| **Allenamento mirato + Aiuti progressivi** | Sempre utile: filtro per tipologia/argomento/difficoltà, correzione immediata, «Mostra soluzione», «Svuota risposte», «Rifai con nuovi dati» | `src/ui/pages/Training.tsx` |
| **Simulazione cronometrata + Modalità DSA** | Sempre fondamentale: replica tempi reali dell'appello, salva stato su `localStorage`/IndexedDB anche a pagina chiusa, opzione DSA (riduzione domande o tempo extra +X% secondo le regole del corso) | `src/ui/pages/Exam.tsx`, `content/exam.ts` |
| **Ripasso spaziato (Leitner a 4 box)** | Materie ricche di nozioni/quiz (SO, Algo teoria): gli errori tornano dopo `1 → 3 → 7 → 14` giorni | `src/storage/review.ts`, `src/ui/pages/Review.tsx` |
| **Statistiche, Prontezza, Heatmap & Backup JSON** | Utile quando lo studente fa molte sessioni nel tempo: medie per argomento, punti deboli → avvia allenamento mirato, export/import JSON validato | `src/storage/stats.ts`, `src/storage/backup.ts`, `src/ui/pages/Stats.tsx` |
| **Teoria + `TheoryDrawer` + Ricerca full-text** | Materie in cui lo studente vuole consultare la spiegazione senza uscire dall'esercizio | `content/theory/*.md`, `src/ui/components/TheoryDrawer.tsx` |
| **Guide «da zero»** | Materie con esercizi procedurabili (Algo 2ª parte, Probabilità): guida passo-passo per ogni tipologia d'esame | `content/theory/guida.*.md`, `src/ui/pages/Guides.tsx` |
| **Modalità «Trova l'errore»** | Ottima in qualsiasi materia: mostra uno svolgimento/risposta già compilati con 1 errore sottile da scovare al volo | `src/engine/spot-error.ts`, `src/ui/pages/SpotError.tsx` |
| **Sprint lampo (5–10 domande)** | Materie con tante micro-domande: sessione fulminea sugli argomenti con media più bassa | `src/ui/sprint.ts`, `src/ui/pages/Sprint.tsx` (rotta `#/allenamento/sprint`) |
| **Formulario / Bigino rapido** | Probabilità (distribuzioni notevoli, formule combinatorie) o Algo (ricorrenze, complessità); disattivato automaticamente in Simulazione | `src/ui/components/FormulaDialog.tsx` |
| **Preferiti / Segnalibri** | Utile per salvare domande ostiche da rivedere prima dell'appello | `src/ui/bookmarks.ts`, `src/ui/pages/Bookmarks.tsx`, `BookmarkButton.tsx` |
| **Stampa fascicolo PDF (`@media print`)** | Utile se lo studente vuole stamparsi simulazioni o schede su carta/PDF (già predisposto in `components.css` nero su bianco) | `src/ui/components.css` |
| **Condivisione via seed (`#/simulazione/condivisa/<seed>`)** | Utile per studiare in gruppo facendo la stessa identica prova | `src/ui/router.ts` + `Exam.tsx` |
| **Formule matematiche leggere** | Probabilità / Matematica: usa Unicode (`∑, ∏, ∈, ≤, √, ∞, ∩, ∪`), `<sup>`/`<sub>` e frazioni CSS leggere; valuta KaTeX (lazy) solo se davvero necessario e approvato | `src/ui/markdown.ts`, CSS |
