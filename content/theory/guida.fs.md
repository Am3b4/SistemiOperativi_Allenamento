# Guida: File system, inode e accessi al disco

Come si risolvono gli esercizi su descrittori e link, struttura degli inode, layout su disco e conteggio dei blocchi letti o scritti dalle chiamate di sistema (teoria: [Lez. 4.4](#/teoria/4-4), [Lez. 4.5](#/teoria/4-5), [Lez. 4.5b](#/teoria/4-5b)).

## Quando serve {#quando}

- Un **programma C con open, dup, fork, lseek, read** e la domanda su un offset o su un numero restituito: «Descrittori e link».
- Uno stem con **dimensione del blocco, puntatori diretti e indiretti**: «Inode e puntatori».
- Uno stem con **numero di blocchi del disco, inode, bitmap**: «Layout su disco».
- **Bit del numero di blocco** e dimensione del blocco, e si chiede quanto può essere grande il volume: «Limiti dati dai bit».
- Una domanda del tipo **«quanti blocchi vengono letti/scritti da open, creat, write»** (anche con journaling): «Accessi al disco».

Regola generale: dichiara le convenzioni (numerazione da 0, unità binarie KiB/MiB/GiB, descrittori 0–2 già occupati) e **non mischiare mai** unità decimali e binarie.

## Descrittori, offset e link count {#fs-fd}

### Procedura

1. All'inizio i descrittori **0, 1, 2** sono occupati (stdin, stdout, stderr): la prima `open` restituisce 3.
2. `open` e `dup` restituiscono il **più basso fd libero** (non «il successivo al più alto»). Dopo una `close(k)`, il numero k torna disponibile.
3. Ogni `open` crea una **voce nuova** nella open file table, con offset proprio a 0. `dup` e `fork` **condividono** la voce già esistente: stesso offset per tutti i fd che la condividono.
4. `read(fd, buf, n)` restituisce i byte realmente letti (al massimo fino a fine file) e avanza l'offset di altrettanti. `lseek` imposta l'offset.
5. **Link count** (conta i nomi del file): `link` +1, `unlink` −1, `symlink` non lo modifica (ha un inode proprio). Con link count 0 i dati restano finché qualche fd è aperto.
6. Un **link simbolico** si risolve per nome: se il bersaglio è stato rimosso (dangling), la `open` restituisce −1; un hard link sopravvive all'`unlink` del nome originale.
7. Procedi riga per riga tenendo una tabella: fd → voce → offset, per padre (P) e figlio (F).

### Esempio svolto

File `dati.txt` di 60 byte (link count 1); tutte le `open` con `O_RDWR`, senza `O_APPEND`; dopo la `fork` le righe vengono eseguite una alla volta nell'ordine mostrato.

| Riga | Chiamata | Restituisce | Nota |
| --- | --- | --- | --- |
| 1 | `a = open("dati.txt")` (P) | 3 | primo fd libero |
| 2 | `read(a, buf, 20)` (P) | 20 | offset della voce A = 20 |
| 3 | `b = dup(a)` (P) | 4 | stessa voce A |
| 4 | `read(b, buf, 15)` (P) | 15 | offset di A = 35 |
| 5 | `c = open("dati.txt")` (P) | 5 | voce nuova C, offset 0 |
| 6 | `read(c, buf, 10)` (P) | 10 | offset di C = 10 |
| 7 | `fork()` | 0 | F eredita le voci, condivise |
| 8 | `read(a, buf, 10)` (F) | 10 | A = 45, visibile anche a P |
| 9 | `read(a, buf, 5)` (P) | 5 | A = 50 |
| 10 | `close(b)` (P) | 0 | il fd 4 di P si libera |
| 11 | `open("dati.txt")` (P) | 4 | più basso libero; voce nuova, offset 0 |

Risposta alla domanda «offset di `a` del padre»: **50** (anche quello del figlio è 50).

Link su un altro file: `dati.txt` (link count 1) → `link("dati.txt", "copia.txt")` porta il link count a **2**; `symlink("dati.txt", "sim.lnk")` lo lascia a **2**; `unlink("dati.txt")` lo porta a **1**. Poi `open("copia.txt")` restituisce **3**, mentre `open("sim.lnk")` restituisce **−1** (dangling). Infine `unlink("copia.txt")` porta il link count a **0**, ma l'inode resta in vita finché il fd 3 è aperto.

### Errori tipici

- Credere che dopo la `fork` gli offset siano separati: con offset separati l'offset del padre sarebbe 40 invece di 50.
- Credere che `dup` copi l'offset invece di condividerlo: l'offset del padre risulterebbe 35 invece di 50.
- Pensare che due `open` dello stesso file condividano l'offset (condividono solo `dup` e `fork`).
- Dire «3» per ogni `open`: dopo close/dup2 il più basso libero cambia; oppure usare «il successivo al più alto in uso».
- Far contare il `symlink` nel link count (nell'esempio darebbe 3 invece di 2) o toglierne uno di troppo con `unlink`.
- Dimenticare che `read` si ferma a fine file e restituisce meno di `n`, oppure confondere dimensione del file e byte letti.

## Inode e puntatori diretti/indiretti {#fsi-inode}

### Procedura

1. **Puntatori per blocco**: P = dimensione blocco ÷ dimensione puntatore.
2. **Blocchi indirizzabili**: D + P + P<sup>2</sup> + P<sup>3</sup>, fermandosi al livello di indirezione disponibile (D = puntatori diretti).
3. **Dimensione massima** = blocchi indirizzabili × dimensione blocco. Converti con unità **binarie** (KiB, MiB, GiB; 1 KiB = 1024 byte) se lo stem lo dichiara.
4. **Livello di un blocco logico** (numerati da 0): byte ÷ dimensione blocco, arrotondato per difetto; poi confronta con i confini: diretti 0…D−1, singolo D…D+P−1, doppio fino a D+P+P<sup>2</sup>−1, poi triplo.
5. **Accessi per leggere un blocco** (inode già in memoria): un blocco di puntatori per ogni livello di indirezione attraversato, più il blocco dati: diretto 1, singolo 2, doppio 3, triplo 4.
6. **Posizione dell'inode n** (numerati da 0, tabella che inizia al blocco S, inode da i byte, blocchi da b byte): byte = n × i; blocco = S + ⌊byte ÷ b⌋; offset = byte mod b; settore = blocco × (b ÷ 512) + ⌊offset ÷ 512⌋.

### Esempio svolto

Blocchi da 2 KiB, puntatori da 4 byte, inode con 10 puntatori diretti, un indiretto singolo e uno doppio.

- P = 2048 / 4 = 512 puntatori per blocco.
- Blocchi indirizzabili = 10 + 512 + 512<sup>2</sup> = 10 + 512 + 262144 = **262666**.
- Dimensione massima = 262666 × 2048 = 537939968 byte = **513.02 MiB**.
- Con il solo indiretto singolo: 10 + 512 = 522 blocchi = 1.02 MiB.

Quale livello serve il byte all'offset 700 KiB? Blocco logico = 700 / 2 = 350. Diretti 0–9, singolo 10–521: il blocco 350 è nell'**indiretto singolo**, quindi servono **2 accessi** (blocco di puntatori + blocco dati).

E l'offset 2000 KiB? Blocco 1000: oltre 521 e fino a 262665, quindi **indiretto doppio**, **3 accessi**.

Posizione dell'inode 137: tabella dal blocco 4, inode da 256 byte, blocchi da 4 KiB (4096 byte), settori da 512 byte. Byte = 137 × 256 = 35072; blocco = 4 + ⌊35072 / 4096⌋ = **12**; offset = 35072 mod 4096 = **2304**; settore = 12 × 8 + ⌊2304 / 512⌋ = **100**.

### Errori tipici

- **Stesso valore in altra unità**: dare 537.94 MB (decimali) al posto di 513.02 MiB.
- Dimenticare i puntatori diretti: darebbe 513 MiB, quasi uguale ma diverso con l'arrotondamento a 2 decimali.
- Dimenticare il termine del livello più profondo (P<sup>2</sup>): si otterrebbe 1.02 MiB; oppure sommare P più volte (2P) invece di usare P<sup>2</sup>.
- Confrontare il blocco logico con P<sup>l</sup> senza sottrarre i blocchi già coperti da diretti e livelli precedenti.
- Contare anche la lettura dell'inode (4 accessi per il doppio) o solo i puntatori (2).
- Posizione dell'inode: usare n − 1 (numerazione da 1), dimenticare il blocco iniziale della tabella (blocco 8 invece di 12), dividere per il settore da 512 byte invece che per il blocco.

## Layout su disco {#fsi-layout}

### Procedura

1. Ordine delle regioni: **superblocco** (blocco 0), **inode bitmap**, **data bitmap**, **tabella degli inode**, **data region**.
2. Inode per blocco = dimensione blocco ÷ dimensione inode. Blocchi della tabella = ⌈inode ÷ inode per blocco⌉ (arrotondamento **per eccesso**).
3. Una bitmap ha 1 bit per elemento: un blocco da b byte contiene 8·b bit. Inode bitmap = ⌈inode ÷ (8·b)⌉ blocchi.
4. **Data bitmap**: copre i blocchi della data region, che dipendono a loro volta dalla bitmap. Parti da 1 blocco, calcola i blocchi dati restanti (totale − 1 − inode bitmap − data bitmap − tabella) e aumenta la bitmap finché ⌈blocchi dati ÷ (8·b)⌉ non supera più il valore provato.
5. **Primo blocco della data region** = 1 + inode bitmap + data bitmap + tabella. Blocchi dati = totale − primo blocco dati.
6. **File non vuoti al massimo** = min(inode, blocchi dati): ogni file ha bisogno di un inode e di almeno un blocco.

### Esempio svolto

Disco da 20000 blocchi di 1024 byte (numerati da 0), 300 inode da 128 byte, bitmap con 1 bit per elemento arrotondata per eccesso a blocchi interi.

| Regione | Calcolo | Blocchi |
| --- | --- | --- |
| Superblocco | fisso | 1 (blocco 0) |
| Inode bitmap | ⌈300 / 8192⌉ | 1 (blocco 1) |
| Data bitmap | ⌈19957 / 8192⌉ | 3 (blocchi 2–4) |
| Tabella inode | 1024 / 128 = 8 inode per blocco; ⌈300 / 8⌉ | 38 (blocchi 5–42) |
| Data region | 20000 − 43 | 19957 blocchi, dal blocco 43 |

Il numero massimo di file non vuoti è min(300, 19957) = **300**.

### Errori tipici

- Arrotondare **per difetto** la tabella: ⌊300 / 8⌋ = 37 blocchi, che non bastano per l'ultimo inode.
- Dimenticare il superblocco, oppure assumere un solo blocco per ogni bitmap senza verificare che bastino i bit (qui il primo blocco dati sarebbe 41 invece di 43).
- Contare un bit per **byte** (1 elemento per byte, cioè 8 volte più bitmap del dovuto) invece di un bit per elemento.
- Dimenticare le bitmap: sottrarre dal totale solo la tabella dà 19962 blocchi dati.
- Per il massimo numero di file, usare solo i blocchi dati (o solo gli inode) invece del minimo tra i due.

## Limiti dati dai bit {#fsi-limiti}

### Procedura

1. Scrivi tutto come potenze di due: blocco da 4 KiB = 2<sup>12</sup> byte, da 1 KiB = 2<sup>10</sup>.
2. Con numeri di blocco da b bit i blocchi sono 2<sup>b</sup>, quindi volume massimo = 2<sup>b</sup> × dimensione del blocco: **somma gli esponenti**.
3. Nel verso opposto: bit necessari = log<sub>2</sub>(volume / blocco), cioè **differenza** degli esponenti.
4. Una bitmap grande un blocco da B byte ha 8·B bit, quindi copre 8·B blocchi, cioè 8·B<sup>2</sup> byte di dati.
5. Con gli extent: dimensione coperta = numero di extent × blocchi per extent × dimensione del blocco.

### Esempio svolto

| Domanda | Conto | Risultato |
| --- | --- | --- |
| Numeri di blocco a 30 bit, blocchi da 2 KiB | 2<sup>30</sup> · 2<sup>11</sup> = 2<sup>41</sup> | **2 TiB** |
| Bit per un volume da 64 GiB, blocchi da 4 KiB | 36 − 12 | **24 bit** |
| Dati coperti da una bitmap di un blocco da 4 KiB | 2<sup>15</sup> blocchi · 2<sup>12</sup> | **128 MiB** |
| 4 extent da 2<sup>15</sup> blocchi da 4 KiB | 2<sup>2</sup> · 2<sup>15</sup> · 2<sup>12</sup> = 2<sup>29</sup> | **512 MiB** |

I due casi reali da ricordare, con blocchi da 4 KiB: ext2 a 32 bit → 2<sup>44</sup> = **16 TiB**; ext4 a 48 bit → 2<sup>60</sup> = **1 EiB**.

### Errori tipici

- Fermarsi al numero di blocchi e dimenticare di moltiplicare per la loro dimensione.
- Moltiplicare gli esponenti invece di sommarli.
- Dimenticare che una bitmap ha **8 bit per byte**.
- Confondere il limite del **volume** (bit del numero di blocco) con il limite del **file** (puntatori o extent dell'inode).

## Accessi al disco delle operazioni, journaling {#fsi2-io}

### Procedura

Convenzioni usuali dello stem: si contano i **blocchi** trasferiti (ognuno vale 1); dentro una stessa chiamata un blocco si legge **una volta sola** e resta in memoria; i blocchi modificati si scrivono **una volta sola** alla fine; la cache è vuota tra una chiamata e l'altra; l'atime non si aggiorna; si parte dall'inode della radice.

1. Per ogni directory del percorso: blocco dell'inode (S + ⌊n ÷ inode per blocco⌋) e blocco dati. Poi l'inode del file.
2. Elimina i blocchi **ripetuti** (inode diversi nello stesso blocco) e quelli già in cache.
3. **open**: solo letture, nessun dato del file.
4. **creat**: letture = percorso fino alla directory padre + inode bitmap + blocco del nuovo inode. Scritture = inode bitmap, nuovo inode, blocco dati della directory padre, inode della directory padre (eliminando i duplicati).
5. **write** su file già aperto, di k blocchi: *append* = 1 lettura (data bitmap) + k + 2 scritture (data bitmap, k dati, inode); *sovrascrittura* di blocchi interi = k + 1 scritture (dati e inode per i tempi); *scrittura parziale* = leggi il blocco, poi scrivi dato e inode (1 lettura, 2 scritture).
6. **Journaling**: ogni chiamata è una transazione con TxB, i blocchi nel journal, TxE, poi il checkpoint nelle posizioni finali. Con J blocchi nel journal: 2J + 2 scritture. *Metadata journaling*: J = solo metadati, i dati si scrivono una volta fuori dal journal. *Data journaling*: J comprende anche i dati.

### Esempio svolto

Tabella degli inode dal blocco 3, 8 inode per blocco, numerati da 0; inode bitmap nel blocco 1, data bitmap nel blocco 2. Percorso `/home/dati/rapporto.txt`; il file ha inode 13, il nuovo inode per la `creat` è il 22.

| Directory | Inode | Blocco dell'inode | Blocco dati |
| --- | --- | --- | --- |
| `/` | 2 | 3 | 40 |
| `home` | 5 | 3 | 41 |
| `dati` | 11 | 4 | 42 |

L'inode 13 sta nel blocco 4.

**open.** Sequenza dei blocchi: 3, 40, 3, 41, 4, 42, 4. Senza ripetizioni: b3, b40, b41, b4, b42 → **5 letture** (il conteggio ingenuo 2 × 3 + 1 darebbe 7).

**open con cache parziale.** Se in cache ci sono già inode e blocco dati di `/` e `home`, restano da leggere b4 e b42: **2 letture**.

**creat** del nuovo file (inode 22 nel blocco 5, directory padre `dati`): letture b3, b40, b41, b4, b42, b1, b5 = **7**; scritture b1, b5, b42, b4 = **4**; totale 11.

**write** successiva di 2 blocchi interi in coda: **1 lettura** e **4 scritture** (5 in totale). Per confronto, sovrascrivere 2 blocchi già allocati costa 3 scritture; una scrittura parziale 1 lettura + 2 scritture.

Totale creat + write senza journal: 11 + 5 = **16**.

**Journaling.** Metadata journaling: creat = 2 · 4 + 2 = 10 scritture; write (2 metadati, 2 dati fuori dal journal) = 2 · 2 + 2 + 2 = 8; totale **18**. Data journaling: creat = 10; write = 2 · 4 + 2 = 10; totale **20**.

### Errori tipici

- Contare 2 letture per directory più 1 senza accorgersi che inode vicini stanno nello stesso blocco (7 invece di 5).
- Leggere solo gli inode e dimenticare i blocchi dati delle directory (che contengono i nomi), oppure contare una lettura di dati del file nella `open`.
- Ignorare la cache, o togliere 2 letture per ogni directory in cache senza controllare i blocchi condivisi.
- creat: dimenticare la lettura dell'inode bitmap, oppure contare 4 scritture quando due blocchi modificati coincidono (si scrive una volta sola).
- write: dimenticare lettura e scrittura della data bitmap nell'append, oppure contare solo i blocchi dati.
- Journaling: dimenticare TxB/TxE o il checkpoint, scambiare metadata e data journaling, contare le scritture senza journal.
