# Guida: Rimpiazzo delle pagine (FIFO, LRU, OPT, Clock)

Una sola famiglia di esercizi: data una stringa di riferimenti e un numero di frame, simulare un algoritmo di rimpiazzo e contare fault, hit, vittime o pagine residenti. Teoria di riferimento: [Lez. 2.7](#/teoria/2-7); per i tempi con i fault vedi [EAT](#/guide/tlb/vm-eat).

## Quando serve {#quando}

- Compare una **stringa di riferimenti** (numeri di pagina) e un numero di frame, e si chiede il numero di page fault, l'hit rate, la pagina sfrattata a un certo riferimento o il contenuto finale della memoria.
- Compaiono più algoritmi da confrontare sulla stessa stringa.

Convenzioni d'esame: paginazione a richiesta pura, frame inizialmente vuoti; **i fault di caricamento nei frame vuoti contano**; i frame vuoti si riempiono in ordine.

## Rimpiazzo: FIFO, LRU, OPT, Clock {#vm-rimpiazzo}

### Procedura

1. Scrivi i riferimenti in riga e prepara una colonna per ogni frame (F0, F1, …) più una colonna «esito».
2. Per ogni riferimento: se la pagina è già in un frame è un **hit** (non cambia i frame; cambia solo lo stato dell'algoritmo, vedi sotto); altrimenti è un **fault**.
3. Fault con frame vuoto: carica la pagina nel primo frame vuoto, senza sfrattare nessuno.
4. Fault con frame tutti pieni: scegli la vittima secondo l'algoritmo e carica la nuova pagina **nel frame della vittima**:
   - **FIFO**: la pagina residente da più tempo (un hit **non** cambia l'ordine di arrivo).
   - **LRU**: la pagina il cui ultimo riferimento è più lontano nel passato (un hit la «ringiovanisce»).
   - **OPT**: la pagina il cui prossimo riferimento è più lontano nel futuro; se più pagine non verranno più riferite, a parità si sfratta quella caricata da più tempo.
   - **Clock** (second chance): ogni frame ha un use bit, che vale 1 al caricamento e a ogni riferimento. La lancetta parte dal frame 0; scorre azzerando i bit a 1 e si ferma sul primo frame con bit 0 (la vittima). Dopo un rimpiazzo la lancetta avanza di una posizione; durante il riempimento resta sul frame 0.
5. Alla fine conta i fault (ogni riga con fault, riempimenti inclusi) e gli hit; hit rate = hit / riferimenti totali.
6. Controllo: fault ≥ numero di pagine distinte (se ≤ frame) e OPT dà il minimo tra gli algoritmi.

### Esempio svolto

Stringa di riferimenti: 5, 1, 5, 4, 3, 1, 3, 5, 4, 1, 3, 2, con **3 frame** inizialmente vuoti. I frame sono mostrati in posizione (un trattino è un frame vuoto).

| Passo | Rif. | FIFO | LRU | OPT |
|---|---|---|---|---|
| 1 | 5 | 5 – – · fault | 5 – – · fault | 5 – – · fault |
| 2 | 1 | 5 1 – · fault | 5 1 – · fault | 5 1 – · fault |
| 3 | 5 | 5 1 – · hit | 5 1 – · hit | 5 1 – · hit |
| 4 | 4 | 5 1 4 · fault | 5 1 4 · fault | 5 1 4 · fault |
| 5 | 3 | 3 1 4 · fault, sfratta 5 | 5 3 4 · fault, sfratta 1 | 5 1 3 · fault, sfratta 4 |
| 6 | 1 | 3 1 4 · hit | 1 3 4 · fault, sfratta 5 | 5 1 3 · hit |
| 7 | 3 | 3 1 4 · hit | 1 3 4 · hit | 5 1 3 · hit |
| 8 | 5 | 3 5 4 · fault, sfratta 1 | 1 3 5 · fault, sfratta 4 | 5 1 3 · hit |
| 9 | 4 | 3 5 4 · hit | 4 3 5 · fault, sfratta 1 | 4 1 3 · fault, sfratta 5 |
| 10 | 1 | 3 5 1 · fault, sfratta 4 | 4 1 5 · fault, sfratta 3 | 4 1 3 · hit |
| 11 | 3 | 3 5 1 · hit | 4 1 3 · fault, sfratta 5 | 4 1 3 · hit |
| 12 | 2 | 2 5 1 · fault, sfratta 3 | 2 1 3 · fault, sfratta 4 | 4 2 3 · fault, sfratta 1 |

| Passo | Rif. | Frame (use bit) | Esito | Lancetta |
|---|---|---|---|---|
| 1 | 5 | 5(1) – – | fault | 0 |
| 2 | 1 | 5(1) 1(1) – | fault | 0 |
| 3 | 5 | 5(1) 1(1) – | hit | 0 |
| 4 | 4 | 5(1) 1(1) 4(1) | fault | 0 |
| 5 | 3 | 3(1) 1(0) 4(0) | fault, sfratta 5 | 1 |
| 6 | 1 | 3(1) 1(1) 4(0) | hit | 1 |
| 7 | 3 | 3(1) 1(1) 4(0) | hit | 1 |
| 8 | 5 | 3(1) 1(0) 5(1) | fault, sfratta 4 | 0 |
| 9 | 4 | 3(0) 4(1) 5(1) | fault, sfratta 1 | 2 |
| 10 | 1 | 1(1) 4(1) 5(0) | fault, sfratta 3 | 1 |
| 11 | 3 | 1(1) 4(0) 3(1) | fault, sfratta 5 | 0 |
| 12 | 2 | 1(0) 2(1) 3(1) | fault, sfratta 4 | 2 |

Nella tabella del Clock, tra parentesi c'è lo use bit di ogni frame dopo il passo; «Lancetta» è la posizione della lancetta dopo il passo.

Riepilogo sulla stessa stringa:

| Algoritmo | Fault | Hit | Hit rate | Pagine residenti alla fine |
|---|---|---|---|---|
| FIFO | 7 | 5 | 41.7 % | {1, 2, 5} |
| LRU | 10 | 2 | 16.7 % | {1, 2, 3} |
| OPT | 6 | 6 | 50.0 % | {2, 3, 4} |
| Clock | 9 | 3 | 25.0 % | {1, 2, 3} |

Osservazioni: OPT è il minimo (6 fault) e fa da riferimento ideale; su questa stringa FIFO (7) batte LRU (10), quindi LRU non è sempre migliore di FIFO; il Clock approssima LRU ma può discostarsene (9 fault). Esempio di vittima: al riferimento 5 (pagina 3) FIFO sfratta 5, LRU sfratta 1, OPT sfratta 4, Clock sfratta 5.

### Errori tipici

- **Non contare i fault di caricamento iniziali**: con FIFO si direbbe 4 fault invece di 7.
- **FIFO che aggiorna l'ordine a ogni hit** (diventerebbe LRU): un hit non sposta la pagina nella coda.
- **LRU senza ringiovanire sugli hit**: l'ultimo riferimento va aggiornato anche quando la pagina c'è già.
- **OPT guardando il passato** invece del futuro, o ignorando lo spareggio: a parità si sfratta la pagina caricata da più tempo.
- **Clock**: dimenticare che lo use bit parte da 1 al caricamento, non spostare la lancetta dopo il rimpiazzo, o sfrattare il frame puntato senza azzerare prima i bit a 1.
- **Hit rate al posto del fault rate** (o viceversa): 41.7 % e 58.3 % per FIFO; ricorda che il denominatore sono **tutti** i riferimenti.
- **Scambiare le vittime tra algoritmi**: ogni algoritmo ha la sua traccia, non riusare lo stato di un altro.
- **Anomalia di Belady**: solo FIFO può avere più fault con più frame; non è un errore di calcolo, ma non vale per LRU e OPT.
