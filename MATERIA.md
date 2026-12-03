# Configurazione della materia (compilare prima del Bootstrap)

Compila i campi qui sotto prima di eseguire `BOOTSTRAP.md`. Non serve essere formali: bastano pochi appunti chiari e i PDF nelle cartelle `Esami/`, `Lezioni/`, `Esercizi/`.

---

## 1. Identità del progetto

- **Titolo completo del sito**: Allenamento Sistemi Operativi
- **Titolo breve (PWA / telefono)**: Sistemi Op.
- **Materia / Corso di laurea / Canale**: Sistemi Operativi (Informatica, L-31
- **Sigla corta (2–5 caratteri maiuscoli/minuscoli, per icona PWA, cache SW e localStorage)**: SO
- **Nome repository GitHub** (`base` su Pages = `/<NomeRepo>/`): SistemiOperativi_Allenamento
- **Nome pacchetto npm (`package.json`, minuscolo con trattini)**: allenamento-sistemi-operativi

## 2. Struttura reale dell'esame

Descrivi com'è fatto l'esame (tempi, fasi, tipi di domande, punteggio, penalità, eventuali regole DSA o prove in itinere):

- **Archetipo prevalente** *(scegli o descrivi: `quiz-raffica` | `multi-fase` | `esercizi-parametrici` | `ibrido`)*: multifase
- **Struttura delle parti e tempi**: 48 domande (teoria e esercizi) in 30 minuti
  <!-- Esempi:
       - Sistemi Operativi: 48 domande a risposta multipla (4 opzioni) in 30 minuti. Risposta esatta +X, errata -Y (oppure 0), sufficienza 18/30.
       - Algoritmi 1/2: Fase 1 = 15 domande rapide di teoria/complessità in 15 minuti (sbarramento?); Fase 2 = 2 esercizi scritti/pseudocodice in 2 ore.
       - Probabilità: 4-5 esercizi con calcolo di probabilità, variabili aleatorie, distribuzioni notevoli e passaggi numerici/simbolici.
  -->
- **Punteggio e penalità errori / domande non risposte**: Corretta: +2; Non data: 0; Errata:-1; riproporzinato su 30, 18 per passare
- **Adattamenti DSA / tempi aggiuntivi (se previsti)**: Si, chiedero al professore quali
- **Serve supporto formule matematiche (LaTeX leggero / simboli Unicode)?** *(Sì / Poca / No)*: Si

## 3. Materiali inseriti nelle cartelle locali

Spunta o annota cosa hai messo nelle cartelle:

- `Esami/`: Non ci sono prove degli anni scorsi, chiederov
- `Lezioni/`: 22 lezioni, manca la 5a parte(Argomenti Avanzati — sicurezza, virtualizzazione moderna (VM/container), sistemi distribuiti, SO mobile.)
- `Esercizi/`: Non so se gli esercizi saranno come all esame, per ogni lezione (prendendo spunto dagli esercizi) genera i tipi di esercizi (dopo per tipo di esercizio genera gli esercizi), sia domande di teoria che esercizi.
- `Libro/`: Operating Systems: Three Easy Pieces — Arpaci-Dusseau & Arpaci-Dusseau, il pdf non c'e

## 4. Moduli desiderati (vedi `docs/CATALOGO-FEATURE.md`)

Indica quali moduli vuoi includere oltre al nucleo base (Allenamento + Simulazione d'esame + A11y + PWA):

- [X] Ripasso spaziato (Leitner a 4 box)
- [X] Statistiche, Prontezza d'esame, Heatmap studio, Countdown appello & Backup JSON
- [X] Teoria consultabile con `TheoryDrawer` laterale e ricerca full-text
- [X] Guide pratiche «da zero» su come affrontare le tipologie d'esame
- [ ] Modalità «Trova l'errore»
- [X] Sprint lampo (sessione rapida sugli argomenti deboli)
- [X] Formulario / Bigino rapido (disattivato in simulazione)
- [ ] Laboratorio interattivo / Simulatore visivo (specifica cosa: ________)
- [X] Preferiti / Segnalibri esercizi
- [X] Stampa fascicolo PDF (`@media print`)
- [X] Condivisione prova via link / seed deterministico

## 5. Note aggiuntive e priorità
