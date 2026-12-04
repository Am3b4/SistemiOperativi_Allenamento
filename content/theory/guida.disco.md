# Guida: I/O, dischi e SSD

Come si risolvono, passo per passo, gli esercizi numerici su costi di I/O, tempi del disco, scheduling delle richieste e SSD (teoria: [Lez. 4.1](#/teoria/4-1), [Lez. 4.2](#/teoria/4-2), [Lez. 4.3](#/teoria/4-3)).

## Quando serve {#quando}

- Lo stem parla di **GHz, cicli, poll o interrupt al secondo**, trasferimenti PIO/DMA: vai a «Costi di I/O».
- Compaiono **RPM, seek, MB/s e KB**: vai a «Tempo di accesso al disco».
- C'è una **testina su un cilindro e una coda di richieste**: vai a «Scheduling del disco».
- Si parla di **pagine, blocchi flash, garbage collection, cicli P/E, queue depth**: vai a «Calcoli sugli SSD».

Regola generale: scrivi prima le **unità** di ogni dato, poi la formula, poi i numeri. Quasi tutti gli errori nascono da un'unità sbagliata (ms al posto di s, KB al posto di MB, MHz al posto di GHz).

## Costi di I/O: polling, interrupt, DMA {#io-costi}

### Procedura

1. Calcola i **cicli spesi al secondo**: eventi al secondo × cicli per evento.
2. Dividi per i **cicli offerti al secondo** (frequenza in Hz; 1 GHz = 10<sup>9</sup> Hz) e moltiplica per 100 per avere la percentuale.
3. Per il **PIO**: byte ÷ byte per parola = parole; parole × cicli per parola = cicli. Se la dimensione è in KiB, moltiplica per 1024.
4. Per il **punto di pareggio PIO/DMA**: poni (N ÷ parola) · cicli per parola = costo fisso del DMA e ricava N; riconvertilo in KiB solo alla fine.
5. Per il **polling sprecato**: tempo di attesa ÷ (tempo di calcolo + tempo di attesa).
6. Per **polling o interrupt?** confronta il costo del polling (= la latenza del dispositivo, la CPU resta occupata) con il costo fisso dell'interrupt: vince il minore, il risparmio è la differenza.

### Esempio svolto

Convenzioni dichiarate: 1 KiB = 1024 byte, 1 GHz = 10<sup>9</sup> Hz.

**a) Polling.** CPU a 2 GHz, 50000 poll al secondo, 400 cicli per poll.
Cicli spesi: 50000 × 400 = 20000000 al secondo. Cicli offerti: 2·10<sup>9</sup>. Percentuale: 20000000 / 2000000000 = 0.01, cioè **1 %**.

**b) Interrupt.** Stessa CPU, 10000 interrupt al secondo da 3000 cicli ciascuno: 30000000 / 2000000000 = 0.015, cioè **1.5 %**.

**c) PIO.** Trasferimento di 16 KiB con parole da 8 byte e 2 cicli per parola: 16 · 1024 = 16384 byte = 2048 parole; 2048 × 2 = **4096 cicli**.

**d) Pareggio.** Il DMA costa 6144 cicli fissi; il PIO usa parole da 4 byte e 3 cicli per parola. 6144 / 3 = 2048 parole = 8192 byte = **8 KiB**. Sopra 8 KiB conviene il DMA, sotto il PIO.

**e) Polling sprecato.** Un thread alterna 6 ms di calcolo e 4 ms di attesa su disco con polling: 4 / (6 + 4) = **40 %**.

**f) Polling o interrupt.** Una scheda di rete risponde in 4 µs, gestire un interrupt costa 9 µs di CPU: il polling costa 4 µs, l'interrupt 9 µs. Vince il **polling**, con **5 µs** risparmiati per richiesta.

### Errori tipici

- Usare 1 GHz = 10<sup>6</sup> Hz: nel punto (a) si otterrebbe 2000 %, un valore impossibile.
- Dimenticare ×100 (dare la frazione 0.01 al posto di 1 %).
- PIO: contare un ciclo per byte invece che per parola, oppure usare 1 KiB = 1000 byte (stesso ordine di grandezza, risposta diversa).
- Pareggio: lasciare il risultato in parole o in byte quando lo stem chiede KiB.
- Sprecato: dividere per il solo tempo di calcolo (darebbe 66.7 % nel punto e) o dare la quota di CPU *utile* (60 %).
- Polling o interrupt: sommare i due costi invece di sottrarli, o scegliere la strategia più costosa.

## Tempo di accesso al disco {#disk-tempo}

### Procedura

1. **Durata di un giro**: 60000 / RPM ms.
2. **Rotazione media** = mezzo giro (non un giro intero).
3. **Trasferimento**: KB ÷ (MB/s) dà direttamente ms, perché 1 KB = 10<sup>3</sup> byte e 1 MB = 10<sup>6</sup> byte (convenzione decimale dichiarata negli stem).
4. **T<sub>I/O</sub>** = seek + rotazione media + trasferimento (letture casuali).
5. **Velocità effettiva** = KB ÷ T<sub>I/O</sub> in ms = MB/s.
6. **File in N richieste casuali**: N × T<sub>I/O</sub> del blocco. **Lettura sequenziale**: un solo seek e una sola rotazione, poi trasferimento continuo di tutto il file.

### Esempio svolto

Disco a 7200 RPM, seek medio 6 ms, velocità sostenuta 120 MB/s (1 KB = 10<sup>3</sup> byte, 1 MB = 10<sup>6</sup> byte).

| Voce | Calcolo | Valore |
| --- | --- | --- |
| Un giro | 60000 / 7200 | 8.33 ms |
| Rotazione media | metà giro | 4.17 ms |
| Trasferimento di 48 KB | 48 / 120 | 0.40 ms |
| T<sub>I/O</sub> | 6 + 4.17 + 0.40 | 10.57 ms |
| Velocità effettiva | 48 / 10.57 | 4.54 MB/s |

Ora un file da 20 MB letto in blocchi da 8 KB:

- Blocchi: 20000 KB / 8 KB = 2500 richieste.
- T<sub>I/O</sub> di un blocco da 8 KB: 6 + 4.17 + 0.07 = 10.23 ms.
- Lettura casuale: 2500 × 10.23 = 25583.33 ms = **25.58 s**.
- Lettura sequenziale: 6 + 4.17 + 20000 / 120 = **176.83 ms**.
- Rapporto: 25583.33 / 176.83 = **144.7** volte più lenta la lettura casuale.

### Errori tipici

- Usare un **giro intero** al posto di mezzo: nell'esempio darebbe 14.73 ms invece di 10.57 ms.
- Dimenticare il seek (4.57 ms) o la rotazione (6.40 ms).
- Scambiare ms e s, oppure KB e MB: 48 KB / 120 MB/s va letto come 0.40 ms, non 0.40 s; la velocità di picco (120 MB/s) non è quella effettiva.
- «Stesso valore in altra unità»: dare 25583.33 ms quando si chiedono i secondi, o confondere MB (decimali) con MiB (binari) quando lo stem dichiara le unità.
- Nel confronto casuale/sequenziale, ignorare il seek del casuale (10.58 s) o invertire il rapporto.

## Scheduling del disco {#disk-scheduling}

### Procedura

1. Leggi le **convenzioni dello stem**: cilindri 0…max, posizione e **direzione** iniziale della testina, regola di spareggio.
2. Ordina le richieste: quelle **davanti** alla testina (nella direzione di marcia) e quelle **dietro**.
3. Scrivi il **percorso** come sequenza di cilindri e il totale come somma dei valori assoluti delle differenze consecutive.
4. Regole per algoritmo:
   - **FCFS**: ordine di arrivo.
   - **SSTF**: sempre la richiesta più vicina; a parità, il cilindro minore.
   - **SCAN**: avanti fino all'**estremo** del disco, poi inverte e arriva all'ultima richiesta dietro.
   - **LOOK**: come SCAN ma inverte all'ultima richiesta davanti, senza toccare l'estremo.
   - **C-SCAN**: avanti fino all'estremo, **salto** all'estremo opposto (il salto si conta nel totale), poi nella stessa direzione.
   - **C-LOOK**: come C-SCAN, ma dall'ultima richiesta salta direttamente alla richiesta più lontana dall'altro lato (salto contato).
5. L'**ordine di servizio** è il percorso senza gli estremi e senza i salti (non sono richieste).

### Esempio svolto

Cilindri 0–149, testina sul cilindro 60 in movimento verso i cilindri crescenti. Coda in ordine di arrivo: 22, 131, 75, 55, 118, 9, 90. Spareggio SSTF: cilindro minore; il salto di C-SCAN e C-LOOK si conta.

| Algoritmo | Percorso | Spostamenti | Totale |
| --- | --- | --- | --- |
| FCFS | 60 → 22 → 131 → 75 → 55 → 118 → 9 → 90 | 38 + 109 + 56 + 20 + 63 + 109 + 81 | 476 |
| SSTF | 60 → 55 → 75 → 90 → 118 → 131 → 22 → 9 | 5 + 20 + 15 + 28 + 13 + 109 + 13 | 203 |
| SCAN | 60 → 75 → 90 → 118 → 131 → 149 → 55 → 22 → 9 | 15 + 15 + 28 + 13 + 18 + 94 + 33 + 13 | 229 |
| LOOK | 60 → 75 → 90 → 118 → 131 → 55 → 22 → 9 | 15 + 15 + 28 + 13 + 76 + 33 + 13 | 193 |
| C-SCAN | 60 → 75 → 90 → 118 → 131 → 149 → 0 → 9 → 22 → 55 | 15 + 15 + 28 + 13 + 18 + 149 + 9 + 13 + 33 | 293 |
| C-LOOK | 60 → 75 → 90 → 118 → 131 → 9 → 22 → 55 | 15 + 15 + 28 + 13 + 122 + 13 + 33 | 239 |

Ordine di servizio di SCAN e LOOK: 75, 90, 118, 131, 55, 22, 9. Ordine di C-SCAN e C-LOOK: 75, 90, 118, 131, 9, 22, 55.

La terza richiesta servita da C-LOOK è quindi il cilindro **118**.

### Errori tipici

- **Direzione sbagliata**: con la stessa coda ma moto iniziale verso i cilindri decrescenti, SCAN farebbe 191 e LOOK 173 invece di 229 e 193.
- **Salto non contato** in C-SCAN/C-LOOK: nell'esempio i totali scenderebbero a 144 e 117.
- Confondere **SCAN con LOOK** (l'estremo si raggiunge solo con SCAN) e **C-SCAN con C-LOOK**.
- Inserire gli estremi o il salto nell'ordine di servizio: sono spostamenti, non richieste servite.
- SSTF: scegliere la più vicina al cilindro *iniziale* invece che alla posizione *corrente*, oppure ignorare lo spareggio.

## Calcoli sugli SSD {#ssd-calcoli}

### Procedura

1. **WAF di un ciclo di garbage collection** = pagine del blocco ÷ pagine liberate (= blocco − pagine valide copiate). Il numeratore conta tutte le scritture flash (copie + dati nuovi), il denominatore solo i dati nuovi dell'host.
2. **Endurance in anni** = (cicli P/E × capacità) ÷ (GB scritti al giorno dall'host × WAF × 365).
3. **TBW** = cicli P/E × capacità ÷ WAF, convertito in TB (1 TB = 1000 GB).
4. **IOPS** (legge di Little) = queue depth ÷ latenza in secondi; con la latenza in µs: QD ÷ latenza × 10<sup>6</sup>. Se c'è un limite dell'interfaccia, si prende il minimo.
5. **Queue depth minima** per un obiettivo di IOPS = IOPS × latenza (in secondi), arrotondata per eccesso.

### Esempio svolto

**a) WAF.** Un blocco ha 128 pagine, 96 valide. La GC le copia (96 scritture) e libera 32 pagine per l'host. Scritture flash = 96 + 32 = 128; scritture host = 32; WAF = 128 / 32 = **4**.

**b) Endurance.** SSD da 512 GB, 3000 cicli P/E, WAF 3, l'host scrive 150 GB al giorno, anno di 365 giorni: 3000 × 512 / (150 × 3 × 365) = **9.35 anni**. TBW: 3000 × 512 / 3 / 1000 = **512 TB**.

**c) IOPS.** Latenza 125 µs, queue depth 6: 6 / 125 · 10<sup>6</sup> = **48000 IOPS**. Con un'interfaccia limitata a 40000 IOPS il risultato è **40000**.

**d) Queue depth.** Latenza 80 µs, obiettivo 200000 IOPS: 200000 × 80 · 10<sup>-6</sup> = **16**.

### Errori tipici

- WAF come pagine del blocco ÷ pagine *valide* (darebbe 1.33), oppure valide ÷ liberate (3, manca il +1 dei dati host), oppure il reciproco (0.25).
- Endurance: ignorare il WAF (28.05 anni invece di 9.35), applicarlo due volte, usare 360 giorni, lasciare il risultato in giorni.
- IOPS: usare la latenza in µs come se fosse in ms (48 IOPS), ignorare la queue depth, ignorare il limite dell'interfaccia.
- Queue depth: arrotondare per difetto, o dare un valore doppio «per sicurezza» quando si chiede il **minimo**.
- «Stesso valore in altra unità»: TBW in GB (512000 GB) quando si chiedono TB.
