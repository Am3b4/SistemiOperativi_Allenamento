---
name: fase
description: Avvia o riprende la fase corrente del piano (docs/PIANO.md), seguendo PROMPT.md e handoff.md.
argument-hint: "[numero fase, opzionale]"
disable-model-invocation: true
---

Esegui il protocollo di `PROMPT.md`, sezioni 1–3, a partire da `handoff.md`.

Fase richiesta: $ARGUMENTS
Se non indicata, usa quella segnata in `handoff.md` come "in corso" o "Prossima fase". Se l'argomento contraddice `handoff.md`, fermati e chiedi chiarimenti.

Quando tutti i checkpoint della fase sono spuntati, proponi all'utente di eseguire `/handoff`.
