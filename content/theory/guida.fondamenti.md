# Guida: tempo medio con cache e aritmetica dei puntatori

Due famiglie di esercizi brevi ma molto frequenti: si risolvono con poche formule, purché si leggano bene le convenzioni dello stem.

## Quando serve {#quando}

- Lo stem parla di hit rate, tempo di accesso a cache e memoria, linee, capacità o bit di indirizzo: vai a [Tempo medio con cache](#/guide/fondamenti/arch-cache). Teoria: [Lez. 1.1](#/teoria/1-1).
- Lo stem mostra codice C con puntatori, array o matrici e chiede un indirizzo, una differenza o un `sizeof`: vai a [Aritmetica dei puntatori](#/guide/fondamenti/c-puntatori). Teoria: [Lez. 1.3](#/teoria/1-3).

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
