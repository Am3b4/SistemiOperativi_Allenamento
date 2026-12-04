# Guida: scheduling della CPU

Costruire il diagramma di Gantt e ricavare completamento, attesa, turnaround e risposta. Gli esempi usano tutti gli stessi quattro processi, così le politiche si confrontano direttamente.

| Processo | Arrivo (ms) | Burst CPU (ms) |
| --- | --- | --- |
| P1 | 0 | 7 |
| P2 | 2 | 4 |
| P3 | 3 | 1 |
| P4 | 5 | 3 |

Convenzioni valide ovunque: context switch nullo; turnaround = completamento − arrivo; attesa = turnaround − burst CPU − burst I/O; risposta = primo avvio − arrivo.

## Quando serve {#quando}

Lo stem fornisce una tabella di processi (arrivo, burst, a volte quanto o sequenza CPU–I/O) e chiede un tempo di completamento, un'attesa, un turnaround o una risposta, per un processo o in media. Teoria: [Lez. 2.2](#/teoria/2-2).

## FCFS {#sched-fcfs}

### Procedura {#sched-fcfs-procedura}

1. Ordina i processi per istante di arrivo (a parità, per indice).
2. Esegui ogni processo fino alla fine del burst, senza interruzioni.
3. Se la CPU è libera e nessuno è arrivato, segna un tratto idle.
4. Per ogni processo: completamento dal Gantt, poi turnaround e attesa con le formule.
5. Le medie si fanno sommando i valori e dividendo per il numero di processi.

### Esempio svolto {#sched-fcfs-esempio}

```
| P1 0–7 | P2 7–11 | P3 11–12 | P4 12–15 |
```

| Processo | Completamento | Turnaround | Attesa |
| --- | --- | --- | --- |
| P1 | 7 | 7 | 0 |
| P2 | 11 | 9 | 5 |
| P3 | 12 | 9 | 8 |
| P4 | 15 | 10 | 7 |

Attesa media = (0 + 5 + 8 + 7)/4 = 5. Turnaround medio = 8.75.

### Errori tipici {#sched-fcfs-errori}

- Applicare SJF (burst minore) invece di servire in ordine di arrivo.
- Dare il turnaround al posto dell'attesa (mancano le sottrazioni dei burst) o sottrarre i burst ma non l'arrivo.
- Dare il completamento senza sottrarre l'arrivo.

## SJF non preemptive {#sched-sjf}

### Procedura {#sched-sjf-procedura}

1. All'istante 0 (o quando la CPU si libera) considera i soli processi già arrivati.
2. Scegli quello con burst minore; a parità, arrivo precedente, poi indice minore.
3. Eseguilo fino alla fine: un nuovo arrivato non interrompe, anche se più corto.
4. Ripeti finché ci sono processi, poi calcola le metriche come per FCFS.

### Esempio svolto {#sched-sjf-esempio}

A t = 7 sono pronti P2 (4), P3 (1), P4 (3): vince P3, poi P4, infine P2.

```
| P1 0–7 | P3 7–8 | P4 8–11 | P2 11–15 |
```

| Processo | Completamento | Turnaround | Attesa |
| --- | --- | --- | --- |
| P1 | 7 | 7 | 0 |
| P2 | 15 | 13 | 9 |
| P3 | 8 | 5 | 4 |
| P4 | 11 | 6 | 3 |

Attesa media = (0 + 9 + 4 + 3)/4 = 4.

### Errori tipici {#sched-sjf-errori}

- Servire per ordine di arrivo (FCFS).
- Applicare la prelazione (SRTF): SJF non interrompe il processo in corso.
- Scegliere il burst minore tra **tutti** i processi, anche quelli non ancora arrivati.

## SRTF {#sched-srtf}

### Procedura {#sched-srtf-procedura}

1. A ogni arrivo (e a ogni fine burst) confronta il tempo **residuo** del processo in esecuzione con quello dei pronti.
2. Prelaziona solo se il residuo del nuovo è **strettamente** minore; a parità continua il processo in corso.
3. Un processo prelazionato torna tra i pronti col suo residuo.
4. Annota nel Gantt ogni cambio; il completamento è l'ultimo istante in cui il processo esegue.
5. Calcola le metriche: la risposta è il primo avvio meno l'arrivo.

### Esempio svolto {#sched-srtf-esempio}

A t = 2 arriva P2 (4) mentre P1 ha residuo 5: prelazione. A t = 3 arriva P3 (1) mentre P2 ha residuo 3: prelazione. A t = 5 arriva P4 (3), ma P2 ha residuo 2: nessuna prelazione.

```
| P1 0–2 | P2 2–3 | P3 3–4 | P2 4–7 | P4 7–10 | P1 10–15 |
```

| Processo | Completamento | Turnaround | Attesa |
| --- | --- | --- | --- |
| P1 | 15 | 15 | 8 |
| P2 | 7 | 5 | 1 |
| P3 | 4 | 1 | 0 |
| P4 | 10 | 5 | 2 |

Attesa media = 2.75. Risposta media = 0.5.

### Errori tipici {#sched-srtf-errori}

- Trattare il caso come SJF non preemptive, ignorando la prelazione.
- Confrontare il burst totale invece del residuo.
- Prelazionare a parità di residuo.

## Round Robin {#sched-rr}

### Procedura {#sched-rr-procedura}

1. Disegna la coda dei pronti, in ordine di ingresso.
2. Il primo della coda esegue per al più q ms; se finisce prima, si passa subito al successivo.
3. Se il quanto scade e il burst non è finito, il processo va in fondo alla coda **dopo** i nuovi arrivi dello stesso istante.
4. Aggiorna la coda a ogni istante rilevante, annotando arrivi e rientri.
5. Calcola le metriche; con RR l'attesa include tutte le attese in coda.

### Esempio svolto {#sched-rr-esempio}

Quanto q = 3 ms. A t = 3 scade il quanto di P1 e arriva P3: la coda diventa P2, P3, P1 (nuovo arrivo prima del prelazionato).

```
| P1 0–3 | P2 3–6 | P3 6–7 | P1 7–10 | P4 10–13 | P2 13–14 | P1 14–15 |
```

| Processo | Completamento | Turnaround | Attesa |
| --- | --- | --- | --- |
| P1 | 15 | 15 | 8 |
| P2 | 14 | 12 | 8 |
| P3 | 7 | 4 | 3 |
| P4 | 13 | 8 | 5 |

Attesa media = 6. Risposta media = 2.25.

### Errori tipici {#sched-rr-errori}

- Mettere il prelazionato in coda prima dei nuovi arrivi dello stesso istante.
- Ignorare il quanto (FCFS).
- Non passare subito al successivo quando il burst finisce prima del quanto.

## Burst CPU e I/O {#sched-io}

### Procedura {#sched-io-procedura}

1. Per ogni processo scrivi la sequenza CPU → I/O → CPU.
2. I dispositivi di I/O non hanno contesa: i processi in I/O procedono in parallelo.
3. Alla fine dell'I/O il processo rientra tra i pronti come un nuovo arrivo; a parità di istante i nuovi arrivi precedono i rientri.
4. Se nessuno è pronto, la CPU è idle.
5. Attesa = completamento − arrivo − Σ CPU − Σ I/O: il tempo in I/O **non** è attesa.

### Esempio svolto {#sched-io-esempio}

Politica FCFS. P1 arriva a 0 con CPU 3, I/O 4, CPU 2; P2 arriva a 1 con CPU 5; P3 arriva a 2 con CPU 2, I/O 3, CPU 1.

```
| P1 0–3 | P2 3–8 | P3 8–10 | P1 10–12 | idle 12–13 | P3 13–14 |
```

| Processo | Completamento | Turnaround | Attesa |
| --- | --- | --- | --- |
| P1 | 12 | 12 | 3 |
| P2 | 8 | 7 | 2 |
| P3 | 14 | 12 | 6 |

Attesa media = (3 + 2 + 6)/3 ≈ 3.67. Nota l'intervallo idle tra 12 e 13: P3 è ancora in I/O.

### Errori tipici {#sched-io-errori}

- Non sottrarre i burst di I/O dall'attesa.
- Far competere i processi per l'I/O come se fosse un'unica risorsa.
- Dimenticare il tratto idle e anticipare il secondo burst di P3.
