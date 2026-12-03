---
name: bootstrap
description: Avvia il Bootstrap iniziale (Fase 0) leggendo MATERIA.md ed eseguendo BOOTSTRAP.md per estrarre i PDF e generare PRD, UAC e PIANO su misura.
disable-model-invocation: true
---

Esegui dall'inizio alla fine la procedura definita in `BOOTSTRAP.md`:
1. Leggi `MATERIA.md`, `docs/CATALOGO-FEATURE.md`, `docs/DESIGN-SYSTEM.md` e `docs/CONTENUTI.md`.
2. Estrai i PDF con `python scripts/extract_pdfs.py` e produci `.local/esami-digest.md`.
3. Proponi all'utente architettura, archetipo d'esame, moduli selezionati e piano a fasi, attendendo conferma prima di personalizzare i segnaposto e generare `docs/PRD.md`, `docs/UAC.md`, `docs/PIANO.md` e `content/topics.ts`.
