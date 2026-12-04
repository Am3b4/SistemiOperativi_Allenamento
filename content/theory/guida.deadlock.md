# Guida: Banchiere e rilevamento del deadlock

Due esercizi a matrici sulle risorse con più istanze per tipo: si lavora per righe e si ripete un passo semplice finché si può.

## Quando serve {#quando}

Serve quando il testo dà matrici di allocazione, massimo o richiesta e un vettore delle risorse disponibili, e chiede se lo stato è sicuro, quale sequenza esiste, se una richiesta si può accordare o chi è in deadlock. La teoria è nella scheda [Lez. 3.5](#/teoria/3-5).

## Stato sicuro e sequenza {#dl-banchiere}

Uno stato è sicuro se esiste un ordine in cui tutti i processi possono terminare, anche se ciascuno chiede il suo massimo.

### Procedura

1. Calcola la matrice Need riga per riga: Need = Max − Allocation.
2. Imposta Work = Available e segna tutti i processi come non terminati.
3. Cerca il processo non terminato di indice più basso con Need ≤ Work (confronto componente per componente).
4. Se esiste, lo aggiungi alla sequenza e, quando termina, restituisce le risorse: Work = Work + Allocation del processo. Torna al passo 3.
5. Se tutti i processi sono nella sequenza, lo stato è sicuro e la sequenza è la risposta; se ne resta qualcuno senza un candidato, lo stato non è sicuro.
6. Per una richiesta del processo P: verifica prima Richiesta ≤ Need, poi Richiesta ≤ Available; se passano, simula l'assegnazione (Available −= Richiesta, Allocation += Richiesta) e ripeti il test di sicurezza sullo stato ipotetico. La richiesta si accorda solo se lo stato ipotetico è sicuro.

### Esempio svolto

Quattro processi, tre tipi di risorsa A, B, C. Available = (1, 1, 1).

| Proc. | Alloc A | Alloc B | Alloc C | Max A | Max B | Max C |
| --- | --- | --- | --- | --- | --- | --- |
| P1 | 1 | 0 | 2 | 3 | 2 | 2 |
| P2 | 2 | 1 | 0 | 3 | 2 | 1 |
| P3 | 0 | 1 | 1 | 1 | 2 | 3 |
| P4 | 1 | 1 | 0 | 2 | 3 | 1 |

Need: P1 = (2, 2, 0), P2 = (1, 1, 1), P3 = (1, 1, 2), P4 = (1, 2, 1).

Ricerca (convenzione: indice più basso eseguibile, restituzione completa dell'Allocation):

| Passo | Work prima | Scelto |
| --- | --- | --- |
| 1 | (1, 1, 1) | P2 |
| 2 | (3, 2, 1) | P1 |
| 3 | (4, 2, 3) | P3 |
| 4 | (4, 3, 4) | P4 |

Work finale (5, 4, 4). Lo stato è **sicuro** con sequenza **P2, P1, P3, P4**. Al passo 1 P1 non era eseguibile perché (2, 2, 0) ≰ (1, 1, 1).

Richieste sullo stesso stato:

- P2 chiede (0, 1, 0): rientra in Need e in Available, lo stato ipotetico è sicuro, **accordata**.
- P1 chiede (1, 0, 0): rientra in Need e in Available, ma lo stato ipotetico non è sicuro, **negata** (stato non sicuro).
- P3 chiede (2, 0, 0): supera il suo Need, **negata** senza altri controlli.
- P4 chiede (0, 2, 0): rientra in Need ma supera Available, il processo **attende**.

### Errori tipici

- Usare Max al posto di Need nel confronto con Work: sullo stato dell'esempio nessun processo parte e lo stato sembra non sicuro.
- Non restituire le risorse alla terminazione di un processo: la sequenza si ferma troppo presto.
- Scambiare l'ordine dei controlli della richiesta: prima Need, poi Available, poi la sicurezza.
- Accordare una richiesta solo perché Available la copre, senza verificare lo stato ipotetico.
- Confrontare solo una colonna: Need ≤ Work vale per **tutte** le componenti.

## Rilevamento con matrici di allocazione e richiesta {#dl-rilevamento}

Qui non ci sono massimi: si guardano le richieste correnti e si individuano i processi che non potranno mai proseguire.

### Procedura

1. Imposta Work = Available. Un processo senza alcuna risorsa allocata è già terminato; gli altri non lo sono.
2. Cerca il processo non terminato di indice più basso con Request ≤ Work.
3. Se esiste, lo si fa terminare e si restituiscono le sue risorse: Work = Work + Allocation. Torna al passo 2.
4. Quando nessun processo non terminato è eseguibile, quelli rimasti sono in **deadlock** (se non ne rimane nessuno, non c'è deadlock).

### Esempio svolto

Cinque processi, tre tipi di risorsa A, B, C. Available = (0, 0, 1).

| Proc. | Alloc A | Alloc B | Alloc C | Req A | Req B | Req C |
| --- | --- | --- | --- | --- | --- | --- |
| P1 | 1 | 0 | 1 | 0 | 1 | 0 |
| P2 | 0 | 2 | 0 | 0 | 3 | 0 |
| P3 | 2 | 1 | 0 | 0 | 0 | 1 |
| P4 | 0 | 0 | 2 | 1 | 3 | 0 |
| P5 | 1 | 1 | 1 | 0 | 0 | 2 |

Ricerca:

| Passo | Work prima | Termina |
| --- | --- | --- |
| 1 | (0, 0, 1) | P3 |
| 2 | (2, 1, 1) | P1 |
| 3 | (3, 1, 2) | P5 |

Work finale (4, 2, 3): P2 chiede 3 istanze di B e P4 ne chiede 3, ma B disponibile è 2. Processi in deadlock: **P2, P4**. P3, P1 e P5 terminano e il loro ordine di terminazione è P3, P1, P5.

### Errori tipici

- Non restituire le risorse dei processi che terminano: sull'esempio sembrerebbero in deadlock P1, P2, P4, P5.
- Dichiarare in deadlock tutti i processi non eseguibili all'inizio, senza ripetere la ricerca dopo ogni terminazione.
- Confrontare Request con Allocation invece che con Work.
- Dimenticare che un processo senza risorse allocate non può far parte di un deadlock.
- Elencare solo i processi che bloccano gli altri: la risposta contiene tutti i processi che restano non terminati.
