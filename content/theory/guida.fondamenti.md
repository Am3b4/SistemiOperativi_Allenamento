# Guida: CPU, cache, indirizzi e puntatori

Quattro famiglie di esercizi brevi ma molto frequenti: si risolvono con poche formule, purché si leggano bene le convenzioni dello stem.

## Quando serve {#quando}

- Compaiono istruzioni, CPI e frequenza in GHz: vai a [Tempo di CPU e CPI](#/guide/fondamenti/arch-cpu).
- Compaiono i bit (o le linee) del bus di indirizzi e una quantità di memoria: vai a [Bit di indirizzo e memoria](#/guide/fondamenti/arch-indirizzi).
- Lo stem parla di hit rate, tempo di accesso a cache e memoria, linee, capacità o bit di indirizzo: vai a [Tempo medio con cache](#/guide/fondamenti/arch-cache). Teoria: [Lez. 1.1](#/teoria/1-1).
- Lo stem mostra codice C con puntatori, array o matrici e chiede un indirizzo, una differenza o un `sizeof`: vai a [Aritmetica dei puntatori](#/guide/fondamenti/c-puntatori). Teoria: [Lez. 1.3](#/teoria/1-3).

## Tempo di CPU e CPI {#arch-cpu}

### Procedura {#arch-cpu-procedura}

1. Scrivi la formula: tempo = istruzioni × CPI / frequenza.
2. Calcola i **cicli** = istruzioni × CPI.
3. Converti la frequenza: 1 GHz = 10<sup>9</sup> cicli al secondo. Scorciatoia: con f in GHz, cicli / f dà direttamente i **nanosecondi**; se i cicli sono in milioni, il risultato è in **millisecondi**.
4. Se le istruzioni sono di tipi diversi, prima trova il CPI medio: somma di (percentuale × CPI del tipo).
5. Per confrontare due CPU con lo stesso programma basta CPI / frequenza: vince il valore **più piccolo**, e il rapporto dice di quante volte.

### Esempio svolto {#arch-cpu-esempio}

Un programma esegue 900 milioni di istruzioni. Il 50% è aritmetico (CPI 1), il 30% accede alla memoria (CPI 5), il 20% sono salti (CPI 2). La CPU ha clock 3 GHz.

| Passo | Conto | Risultato |
| --- | --- | --- |
| CPI medio | 0.5·1 + 0.3·5 + 0.2·2 | 2.4 |
| Cicli | 900 · 10<sup>6</sup> × 2.4 | 2160 · 10<sup>6</sup> |
| Tempo | 2160 · 10<sup>6</sup> / (3 · 10<sup>9</sup>) s | **720 ms** |

Confronto con una CPU a 4 GHz e CPI 4: tempo per istruzione 4/4 = 1 ns contro 2.4/3 = 0.8 ns. La prima è più veloce di **1.25** volte, pur avendo una frequenza minore.

### Errori tipici {#arch-cpu-errori}

- Dividere per il CPI invece di moltiplicare.
- Fare la media semplice dei CPI, senza pesarla con le percentuali.
- Sbagliare di un fattore 1000 tra ns, µs e ms: controlla sempre con gli esponenti.
- Dire che vince la CPU con la frequenza più alta senza guardare il CPI.

## Bit di indirizzo e memoria {#arch-indirizzi}

### Procedura {#arch-indirizzi-procedura}

1. Con n bit gli indirizzi sono 2<sup>n</sup>. Se ogni indirizzo indica **un byte**, la memoria massima è 2<sup>n</sup> byte.
2. Separa le decine: 2<sup>10</sup> = Ki, 2<sup>20</sup> = Mi, 2<sup>30</sup> = Gi, 2<sup>40</sup> = Ti. Le unità dell'esponente danno il moltiplicatore.
3. Se ogni indirizzo indica una **parola** da w byte, moltiplica per w, cioè somma log<sub>2</sub>(w) all'esponente.
4. Nel verso opposto, dalla memoria ai bit: scrivi la capacità come potenza di due e leggi l'esponente.
5. Ogni linea in più **raddoppia**: k linee in più moltiplicano per 2<sup>k</sup>.

### Esempio svolto {#arch-indirizzi-esempio}

| Domanda | Conto | Risultato |
| --- | --- | --- |
| Bus a 27 bit, indirizzamento al byte | 2<sup>27</sup> = 2<sup>7</sup> · 2<sup>20</sup> | **128 MiB** |
| Stesso bus, parole da 4 byte | 2<sup>27</sup> · 2<sup>2</sup> = 2<sup>29</sup> | **512 MiB** |
| Bit per indirizzare 8 GiB | 2<sup>3</sup> · 2<sup>30</sup> = 2<sup>33</sup> | **33 bit** |
| Da 27 a 30 linee | 2<sup>3</sup> volte | da 128 MiB a **1 GiB** |

### Errori tipici {#arch-indirizzi-errori}

- Dividere o moltiplicare per 8: gli indirizzi contano **byte**, non bit.
- Credere che una linea in più aggiunga una quantità fissa: raddoppia.
- Confondere il bus di indirizzi con il bus dati, che decide solo quanti byte passano per volta.

## Tempo medio con cache {#arch-cache}

### Procedura {#arch-cache-procedura}

1. Scrivi i dati con la stessa unità: converti tutto in ns (1 µs = 1000 ns) e l'hit rate in frazione (92 % → 0.92).
2. Leggi **quale modello** dichiara lo stem.
   - Sequenziale (la memoria è interrogata solo dopo il miss): T = t<sub>c</sub> + (1 − h)·t<sub>m</sub>.
   - Parallelo (cache e memoria partono insieme): T = h·t<sub>c</sub> + (1 − h)·t<sub>m</sub>.
3. Due livelli, ognuno interrogato dopo il miss del precedente: T = t<sub>1</sub> + (1 − h<sub>1</sub>)·[t<sub>2</sub> + (1 − h<sub>2</sub>)·t<sub>m</sub>], dove h<sub>2</sub> è locale (calcolato sui soli miss di L1).
4. Se è dato il tempo obiettivo e si chiede l'hit rate, inverti la formula del modello dichiarato (sequenziale: 1 − h = (T − t<sub>c</sub>)/t<sub>m</sub>).
5. Per capacità e linee: byte = valore × 2<sup>10</sup> (KiB) o 2<sup>20</sup> (MiB); linee = capacità / dimensione linea; bit di indirizzo = log<sub>2</sub>(byte).

### Esempio svolto {#arch-cache-esempio}

Una cache ha hit rate 92 %, t<sub>c</sub> = 2 ns; la memoria principale ha t<sub>m</sub> = 80 ns.

- Modello sequenziale: T = 2 + 0.08·80 = 8.4 ns.
- Modello parallelo: T = 0.92·2 + 0.08·80 = 8.24 ns.

Hit rate richiesto: t<sub>c</sub> = 2 ns, t<sub>m</sub> = 100 ns, obiettivo 6 ns, modello sequenziale. Allora 1 − h = (6 − 2)/100 = 0.04, quindi h = 0.96 (96 %). Nel modello parallelo lo stesso obiettivo richiederebbe h ≈ 95.92 %.

Due livelli: h<sub>1</sub> = 90 %, t<sub>1</sub> = 1 ns, h<sub>2</sub> = 75 % locale, t<sub>2</sub> = 10 ns, t<sub>m</sub> = 120 ns. T = 1 + 0.1·(10 + 0.25·120) = 5 ns.

Unità: una cache da 4 KiB contiene 4096 byte; una da 32 KiB con linee da 64 B ha 512 linee.

### Errori tipici {#arch-cache-errori}

- Usare il modello opposto a quello dichiarato (differenza piccola ma sbagliata: 8.24 invece di 8.4).
- Scambiare hit rate e miss rate, o applicare t<sub>m</sub> alla frazione di hit.
- Dimenticare t<sub>c</sub> sui miss (modello sequenziale) o sul termine dei hit.
- Fare la media semplice (t<sub>c</sub> + t<sub>m</sub>)/2 senza pesi.
- A due livelli: scordare t<sub>2</sub> sui miss di L1, ignorare i miss di L2 o scambiare h<sub>1</sub> e h<sub>2</sub>.
- Confondere KB (1000 B) e KiB (1024 B), o byte e bit.

## Aritmetica dei puntatori {#c-puntatori}

### Procedura {#c-puntatori-procedura}

1. Ricava le dimensioni dei tipi dallo stem (qui: `char` 1, `short` 2, `int` 4, `double` 8, puntatore 8 byte).
2. `p + k` con `p` di tipo `T *` vale indirizzo(p) + k·`sizeof(T)`: lo spostamento è in **elementi**, non in byte.
3. Per `T a[R][C]` memorizzato per righe: `&a[i][j]` = base + (i·C + j)·`sizeof(T)`. Usa il numero di **colonne**, mai di righe.
4. `q - p` tra puntatori a `T` dà la differenza in elementi (byte / `sizeof(T)`); dopo un cast a `char *` si misura in byte.
5. `sizeof` di un array = prodotto delle dimensioni × `sizeof` del tipo; `sizeof(a)/sizeof(a[0])` dà il numero di elementi di primo livello.
6. `*(p + k)` con `p = a + s` è `a[s + k]`: parti dall'indice di `p`, non da zero.

### Esempio svolto {#c-puntatori-esempio}

Sia `int *p` con valore 0x1000. Allora `p + 5` = 0x1000 + 5·4 = 0x1014.

Sia `double a[4][6]` con `&a[0][0]` = 0x2000. Per `&a[2][3]`: indice lineare 2·6 + 3 = 15, spostamento 15·8 = 120 byte, indirizzo 0x2078.

Se `int *p = (int *)0x1000` e `int *q = (int *)0x1030`, allora `q - p` = 48/4 = 12 elementi.

`short m[3][5]` occupa 3·5·2 = 30 byte.

Con `int a[] = {10, 20, 30, 40, 50, 60}` e `int *p = a + 1`, l'espressione `*(p + 3)` vale `a[4]` = 50.

### Errori tipici {#c-puntatori-errori}

- Sommare k byte invece di k elementi, o scalare per 8 (dimensione di un puntatore) invece che per il tipo puntato.
- Scambiare riga e colonna, o moltiplicare la riga per il numero di righe.
- Non moltiplicare la riga per le colonne (somma di indici) o dimenticare la scalatura per il tipo.
- Dare la differenza in byte quando è in elementi (o viceversa), o invertire il segno.
- Credere che `sizeof` di un array sia 8 (puntatore) o contare i soli elementi.
- Indicizzare `a` con k ignorando che `p` non punta ad `a[0]`.
