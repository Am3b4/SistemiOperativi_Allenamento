# Guida: scheduling avanzato

MLFQ, priorità con decadimento, lottery, stride e CFS. In ogni esercizio le convenzioni sono dichiarate nello stem: leggile prima di calcolare.

## Quando serve {#quando}

Lo stem descrive uno scheduler diverso da FCFS/RR (code multilivello, biglietti, pass, nice) e chiede coda attuale, priorità, sequenza di vincitori, probabilità o quota di CPU. Teoria: [Lez. 2.3](#/teoria/2-3); per le basi vedi anche [Lez. 2.2](#/teoria/2-2).

## MLFQ {#sched2-mlfq}

### Procedura {#sched2-mlfq-procedura}

1. Annota per ogni coda slice e allotment (CPU cumulativa consentita nel livello prima della retrocessione).
2. I nuovi job entrano in Q0. Esegue il job in testa alla coda più alta non vuota; nella stessa coda vale RR.
3. A ogni istante aggiorna: arrivi (che prelazionano code più basse), consumo di allotment e di slice.
4. Allotment esaurito: retrocessione alla coda successiva. Slice finito ma allotment no: il job va in fondo alla stessa coda.
5. Un job prelazionato resta in testa alla sua coda e riprende con lo slice intero; l'allotment consumato resta.
6. Boost periodico (ogni S ms): tutti i job tornano in Q0 in ordine alfabetico, con allotment e slice azzerati.

### Esempio svolto {#sched2-mlfq-esempio}

Code: Q0 slice 2 e allotment 2; Q1 slice 4 e allotment 4; Q2 FIFO. Job: A arriva a 0 con 9 ms, B a 3 con 3 ms, C a 4 con 2 ms. Nessun boost.

```
| A Q0 0–2 | A Q1 2–3 | B Q0 3–5 | C Q0 5–7 | A Q1 7–10 | B Q1 10–11 | A Q2 11–14 |
```

A viene retrocesso a Q1 a t = 2 e viene prelazionato da B a t = 3; B è retrocesso a t = 5 e C in Q0 finisce a 7. A riprende con slice intero e a t = 10 ha consumato 4 ms in Q1, quindi scende a Q2. Completamenti: C = 7, B = 11, A = 14.

Con un priority boost ogni 10 ms il diagramma cambia: a t = 10 A (appena retrocesso) e B tornano in Q0.

```
| A Q0 0–2 | A Q1 2–3 | B Q0 3–5 | C Q0 5–7 | A Q1 7–10 | A Q0 10–12 | B Q0 12–13 | A Q1 13–14 |
```

I completamenti diventano C = 7, B = 13, A = 14.

### Errori tipici {#sched2-mlfq-errori}

- Trattare lo slice come allotment (retrocedere dopo un solo slice).
- Dimenticare il boost o applicarlo senza azzerare allotment e slice.
- Considerare l'allotment non cumulativo, o far ripartire il prelazionato in fondo alla coda.
- Non far prelazionare il job in corso da un nuovo arrivo in coda più alta.

## Priorità con decadimento {#sched2-decay}

### Procedura {#sched2-decay-procedura}

1. Formula: P = base + cpu_usage/2; valore **più basso** = priorità più alta.
2. Per ogni secondo: somma i tick di CPU usati, poi dimezza: cpu_usage ← (cpu_usage + tick)/2.
3. Ricalcola P subito dopo il dimezzamento.
4. Per scegliere il processo, confronta i P ricalcolati; a parità vince il primo in ordine alfabetico.

### Esempio svolto {#sched2-decay-esempio}

Un processo ha base = 120 e cpu_usage = 24. Usa 8 tick nel secondo 1, nessuno nel secondo 2, 4 nel secondo 3.

| Dopo il secondo | cpu_usage | P |
| --- | --- | --- |
| 0 | 24 | 132 |
| 1 | 16 | 128 |
| 2 | 8 | 124 |
| 3 | 6 | 123 |

Senza dimezzamento si otterrebbe P = 138 al terzo secondo: errore tipico.

### Errori tipici {#sched2-decay-errori}

- Non dimezzare cpu_usage a fine secondo.
- Usare P = base + cpu_usage, dimenticando il fattore 1/2.
- Fermarsi un secondo prima, o ignorare i tick usati.
- Pensare che P più alto significhi priorità più alta.

## Lottery {#sched2-lottery}

### Procedura {#sched2-lottery-procedura}

1. Somma i biglietti: T.
2. Probabilità di vittoria del processo i: t<sub>i</sub>/T; quanti attesi su N estrazioni: N·t<sub>i</sub>/T.
3. Intervalli: numera i biglietti da 1 in ordine di elenco; il processo i possiede [somma precedente + 1, somma precedente + t<sub>i</sub>], estremi inclusi.
4. Per una sequenza di estrazioni, trova l'intervallo di ogni numero.
5. Valute: biglietti globali del processo = budget · locali / Σ locali dell'utente.
6. Unfairness U = min(C<sub>A</sub>, C<sub>B</sub>)/max(C<sub>A</sub>, C<sub>B</sub>): vale 1 se i quanti sono uguali.

### Esempio svolto {#sched2-lottery-esempio}

Biglietti A 30, B 10, C 60 (totale 100).

| Processo | Intervallo | Probabilità |
| --- | --- | --- |
| A | [1, 30] | 0.3 |
| B | [31, 40] | 0.1 |
| C | [41, 100] | 0.6 |

Estrazioni 5, 31, 40, 41, 100, 77, 30: vincono A, B, B, C, C, C, A, cioè A 2, B 2, C 3 quanti. Su 50 quanti C ne riceve in media 30.

Valuta: un utente con 200 biglietti globali assegna ai processi 3 e 1 biglietti locali: ottengono 150 e 50 globali. Se A e B ricevono 18 e 22 quanti, U ≈ 0.82.

### Errori tipici {#sched2-lottery-errori}

- Assegnare gli intervalli in ordine inverso o sbagliare i bordi (estremi inclusi).
- Dividere per i biglietti degli altri processi invece che per il totale.
- Usare i biglietti locali come se fossero globali.

## Stride {#sched2-stride}

### Procedura {#sched2-stride-procedura}

1. Stride del processo = W / biglietti.
2. Parti con i pass indicati (di solito 0).
3. A ogni tick vince il pass **minimo**; a parità, secondo la regola dello stem (qui il primo in elenco).
4. Il vincitore aggiorna pass ← pass + stride.
5. Un nuovo processo riceve come pass iniziale il minimo dei pass in corso, per non monopolizzare la CPU.

### Esempio svolto {#sched2-stride-esempio}

W = 1000; A 100 biglietti (stride 10), B 50 (stride 20), C 25 (stride 40). Tutti partono da 0.

| Tick | Vincitore | pass A | pass B | pass C |
| --- | --- | --- | --- | --- |
| 1 | A | 10 | 0 | 0 |
| 2 | B | 10 | 20 | 0 |
| 3 | C | 10 | 20 | 40 |
| 4 | A | 20 | 20 | 40 |
| 5 | A | 30 | 20 | 40 |
| 6 | B | 30 | 40 | 40 |
| 7 | A | 40 | 40 | 40 |
| 8 | A | 50 | 40 | 40 |

Se compaiono pass 40, 30 e 70, il nuovo processo parte da 30.

### Errori tipici {#sched2-stride-errori}

- Dividere W per il totale dei biglietti, o usare stride = biglietti.
- Sommare i biglietti al pass invece dello stride.
- Applicare lo spareggio inverso.
- Assegnare pass 0 a un nuovo arrivato.

## CFS {#sched2-cfs}

### Procedura {#sched2-cfs-procedura}

1. Peso dalla tabella dei nice: nice −5 → 3121, nice 0 → 1024, nice 5 → 335.
2. Avanzamento del vruntime in Δt ms di CPU: Δvruntime = Δt · 1024 / w (più peso = vruntime più lento).
3. Quota di CPU di un processo sempre pronto: w<sub>i</sub> / Σw.
4. Time slice (convenzione dello stem, senza pesi) = max(sched_latency / n, min_granularity).
5. Al risveglio: vruntime = max(vruntime, min_vruntime − sched_latency).
6. Sequenza: a ogni quanto esegue il vruntime minimo (a parità il primo), poi aggiorna il suo vruntime.

### Esempio svolto {#sched2-cfs-esempio}

Un processo con nice 5 (w = 335) esegue 6 ms: Δvruntime = 6 · 1024/335 ≈ 18.34 ms.

Con sched_latency = 12 ms, min_granularity = 1.5 ms e n = 10 processi: 12/10 = 1.2 < 1.5, quindi lo slice è 1.5 ms.

Due processi sempre pronti, nice 0 e nice 5: quote 75.35 % e 24.65 %.

Risveglio con vruntime 40, min_vruntime 60 e sched_latency 12: max(40, 48) = 48 ms.

Sequenza con A (nice 0, w = 1024) e B (nice −5, w = 3121), Δt = 3 ms, 6 quanti, partenza da 0:

| Quanto | Vincitore | vruntime A | vruntime B |
| --- | --- | --- | --- |
| 1 | A | 3.00 | 0.00 |
| 2 | B | 3.00 | 0.98 |
| 3 | B | 3.00 | 1.97 |
| 4 | B | 3.00 | 2.95 |
| 5 | B | 3.00 | 3.94 |
| 6 | A | 6.00 | 3.94 |

Ignorando i pesi la sequenza sarebbe A, B, A, B, A, B.

### Errori tipici {#sched2-cfs-errori}

- Capovolgere il rapporto: Δt · w / 1024.
- Ignorare il peso (il vruntime avanza come il tempo reale).
- Dimenticare il minimo di min_granularity nello slice.
- Applicare ai risvegli la regola dei nuovi processi (min_vruntime).
- Calcolare le quote con pesi invertiti o lineari nel nice.
