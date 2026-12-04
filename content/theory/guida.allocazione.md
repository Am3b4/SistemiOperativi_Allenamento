# Guida: Allocazione, rilocazione e segmentazione

Tre famiglie di esercizi sulla memoria «contigua»: tradurre un indirizzo con base e bounds, scegliere un buco libero con le politiche fit e tradurre un indirizzo segmentato (stack compreso). Teoria di riferimento: [Lez. 2.4](#/teoria/2-4) e [Lez. 2.5](#/teoria/2-5).

## Quando serve {#quando}

- Compare una coppia di registri **base** e **bounds** e ti viene chiesto un indirizzo fisico o logico: vai a [rilocazione](#/guide/allocazione/mem-rilocazione).
- Compare una **lista di buchi liberi** (con indirizzo iniziale e dimensione) e una o più richieste da soddisfare con first/best/worst/next-fit: vai a [allocazione](#/guide/allocazione/mem-alloc).
- Compare una **tabella di segmenti** con i bit alti dell'indirizzo che selezionano il segmento (code, heap, stack): vai a [segmentazione](#/guide/allocazione/seg-traduzione).

Convenzione valida in tutta la guida: unità binarie (1 KiB = 1024 byte); gli indirizzi esadecimali si scrivono con prefisso `0x` e cifre maiuscole.

## Rilocazione base/bounds {#mem-rilocazione}

### Procedura

1. Stabilisci la direzione: da **logico a fisico** (il processo genera L) oppure da **fisico a logico** (ti danno un indirizzo della RAM).
2. Leggi i registri nella stessa base numerica: se base e bounds sono in esadecimale, resta in esadecimale (oppure converti subito tutto in decimale).
3. Logico → fisico: controlla prima **0 ≤ L < bounds** (bounds escluso). Se il controllo fallisce la risposta è l'eccezione, senza calcolare nulla. Se passa: fisico = base + L.
4. Fisico → logico: L = fisico − base. L'indirizzo è valido solo se cade in **[base, base + bounds)**, cioè se L ≥ 0 e L < bounds.
5. Rileggi il risultato: un fisico valido è sempre ≥ base e < base + bounds.

### Esempio svolto

Un processo ha **base = 14000** e **bounds = 2500** (byte, decimale). Convenzione: L è valido se 0 ≤ L < bounds, altrimenti eccezione.

| Domanda | Controllo | Risposta |
|---|---|---|
| Fisico dell'indirizzo logico 1830 | 1830 < 2500: valido | 14000 + 1830 = **15830** |
| Fisico dell'indirizzo logico 2500 | 2500 non è < 2500 | **eccezione** (l'ultimo valido è 2499, fisico 16499) |
| Logico dell'indirizzo fisico 16100 | 16100 − 14000 = 2100 < 2500 | **2100** |
| Logico dell'indirizzo fisico 13950 | 13950 < base | **eccezione** (distanza dalla base: −50) |

Variante esadecimale: base = 0x4000, bounds = 0x800 (cioè 2048 byte). Il logico 0x7F0 è minore di 0x800, quindi il fisico è 0x4000 + 0x7F0 = **0x47F0**.

### Errori tipici

- **Dimenticare la base**: rispondere con L invece di base + L (o con il fisico invece di fisico − base).
- **Sommare al posto di sottrarre** (o viceversa) nel verso fisico → logico.
- **Saltare il controllo dei bounds**: calcolare base + L anche quando L ≥ bounds.
- **Errore di uno sul limite**: considerare valido L = bounds. L'ultimo indirizzo valido è bounds − 1.
- **Stesso valore, altra base numerica**: 0x800 vale 2048, non 800. Un bounds esadecimale letto come decimale sbaglia anche il controllo.

## Allocazione contigua: first, best, worst e next-fit {#mem-alloc}

### Procedura

1. Disegna la lista dei buchi **in ordine di indirizzo** (B1, B2, …) con dimensione e indirizzo iniziale.
2. Per ogni richiesta, escludi i buchi più piccoli della richiesta. Poi scegli secondo la politica:
   - **first-fit**: il primo buco abbastanza grande (in ordine di indirizzo);
   - **best-fit**: il più piccolo tra quelli abbastanza grandi;
   - **worst-fit**: il più grande;
   - **next-fit**: come first-fit, ma la ricerca parte dal buco **successivo** a quello usato per ultimo e prosegue circolarmente.
3. Spareggio: a parità di dimensione vince il buco con indirizzo minore. Se nessun buco basta, la richiesta fallisce e viene ignorata.
4. Il blocco viene preso **dall'inizio** del buco: l'indirizzo assegnato è l'inizio del buco. Il residuo (dimensione − richiesta) resta nella stessa posizione, con inizio spostato in avanti. Un buco esaurito sparisce.
5. Aggiorna la lista dopo ogni richiesta: le richieste successive vedono i residui.
6. Se ti chiedono il buco più grande o la frammentazione esterna, confronta il **totale libero** con il **buco più grande**: c'è frammentazione esterna se il totale basta ma nessun singolo buco basta.

### Esempio svolto

Memoria contigua, unità KiB. Buchi liberi:

| Buco | Inizio (KiB) | Dimensione (KiB) |
|---|---|---|
| B1 | 8 | 12 |
| B2 | 30 | 6 |
| B3 | 44 | 20 |
| B4 | 70 | 9 |
| B5 | 90 | 15 |

Richieste in ordine: R1 = 7, R2 = 14, R3 = 5, R4 = 10 (KiB). Convenzioni: blocco dall'inizio del buco, residuo in posizione, parità a favore dell'indirizzo minore, next-fit che riparte dal buco successivo all'ultimo usato (all'inizio da B1).

Best-fit, passo per passo:

1. R1 = 7: i buchi abbastanza grandi sono tutti tranne B2; il più piccolo è B4 (9) → indirizzo **70**; B4 diventa (inizio 77, 2 KiB).
2. R2 = 14: restano grandi B3 (20) e B5 (15); il più piccolo è B5 → indirizzo **90**; B5 diventa (inizio 104, 1 KiB).
3. R3 = 5: ora B1 (12), B2 (6), B3 (20) bastano; il più piccolo è B2 → indirizzo **30**; B2 diventa (inizio 35, 1 KiB).
4. R4 = 10: bastano B1 (12) e B3 (20); il più piccolo è B1 → indirizzo **8**; B1 diventa (inizio 18, 2 KiB).

Confronto delle quattro politiche sulle stesse richieste:

| Politica | Indirizzi assegnati (R1, R2, R3, R4) | Buco più grande alla fine |
|---|---|---|
| first-fit | 8, 44, 15, 90 | 9 KiB |
| best-fit | 70, 90, 30, 8 | 20 KiB |
| worst-fit | 44, 90, 51, 8 | 9 KiB |
| next-fit | 8, 44, 70, 90 | 6 KiB |

Frammentazione esterna: dopo il first-fit restano liberi 26 KiB in totale, ma il buco più grande è di 9 KiB; una richiesta da 12 KiB fallisce pur con memoria sufficiente in totale.

### Errori tipici

- **Confondere best e worst**: best-fit non è «il buco più vicino alla richiesta in indirizzo», ma il più piccolo tra quelli sufficienti.
- **Ignorare i residui**: dopo ogni richiesta il buco scelto si accorcia e le richieste successive devono usare la dimensione aggiornata.
- **Next-fit ripartito dall'inizio**: la ricerca riparte dal buco **successivo** all'ultimo usato, non da B1. Se l'ultimo buco usato è sparito, si riparte dal buco che gli seguiva.
- **Scegliere il buco con indirizzo sbagliato**: l'indirizzo assegnato è l'inizio del buco, non la sua fine né il suo residuo.
- **Totale libero al posto del buco più grande**: la somma dei buchi non è lo spazio allocabile in un colpo solo.
- **Richieste fallite**: una richiesta che non entra viene scartata e non sposta il puntatore del next-fit.

## Segmentazione e stack {#seg-traduzione}

### Procedura

1. Scrivi l'indirizzo virtuale in **binario** sul numero di bit indicato (aggiungi gli zeri a sinistra).
2. I primi bit (quanti dice il testo) indicano il **segmento**; i restanti formano l'**offset**. La dimensione massima di un segmento è 2<sup>bit di offset</sup>.
3. Se il segmento non è definito in tabella (per esempio il valore 11), è segmentation fault.
4. Code e heap (crescono verso l'alto): valido se **offset < dimensione**; fisico = base + offset.
5. Stack (cresce verso il basso, la base è l'estremo superiore escluso della regione): calcola l'**offset negativo** = offset − dimensione massima. È valido se il suo modulo è ≤ dimensione; fisico = base + offset negativo.
6. Se il controllo dei limiti fallisce, la risposta è segmentation fault: non calcolare l'indirizzo.

### Esempio svolto

Indirizzi virtuali a 14 bit; i 2 bit più alti selezionano il segmento (00 code, 01 heap, 10 stack, 11 non usato), gli altri 12 bit sono l'offset (massimo 4096 byte per segmento). Basi in esadecimale, dimensioni in byte decimali.

| Segmento | Bit alti | Base | Dimensione | Crescita |
|---|---|---|---|---|
| code | 00 | 0x4000 | 2304 | verso l'alto |
| heap | 01 | 0x6000 | 1536 | verso l'alto |
| stack | 10 | 0x9000 | 1280 | verso il basso |

| Indirizzo virtuale | Binario | Segmento, offset | Esito |
|---|---|---|---|
| 0x07C0 | 00 \| 0111 1100 0000 | code, 1984 | 1984 < 2304: fisico 0x4000 + 1984 = **0x47C0** |
| 0x1700 | 01 \| 0111 0000 0000 | heap, 1792 | 1792 ≥ 1536: **segmentation fault** |
| 0x2F40 | 10 \| 1111 0100 0000 | stack, 3904 | offset negativo 3904 − 4096 = −192; 192 ≤ 1280: fisico 0x9000 − 192 = **0x8F40** |
| 0x2100 | 10 \| 0001 0000 0000 | stack, 256 | offset negativo 256 − 4096 = −3840; 3840 > 1280: **segmentation fault** |
| 0x3000 | 11 \| 0000 0000 0000 | non definito | **segmentation fault** |

### Errori tipici

- **Non togliere i bit del segmento**: usare l'intero indirizzo virtuale come offset (per heap e stack dà un fisico enorme).
- **Stack come se crescesse verso l'alto**: per 0x2F40 base + offset darebbe 0x9F40 invece di 0x8F40.
- **Sottrarre l'offset positivo dalla base**: 0x9000 − 3904 = 0x80C0 non è l'indirizzo giusto; serve l'offset negativo (offset − dimensione massima).
- **Dimenticare il controllo dei limiti**: tradurre comunque e rispondere con un numero invece di segmentation fault.
- **Limiti con ≤**: per code e heap l'offset deve essere strettamente minore della dimensione.
- **Stesso valore, altra base numerica**: confondere 0x47C0 con 47C0 decimale; scrivi sempre il prefisso `0x` quando la risposta è in esadecimale.
