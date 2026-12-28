# Guida: TLB, page table multilivello e tempo di accesso

Quattro famiglie di esercizi sui tempi di accesso e sulle page table: EMAT con TLB, geometria e memoria di una page table multilivello, hit e miss della TLB su un array, tempo di accesso effettivo con page fault. Teoria di riferimento: [Lez. 2.6](#/teoria/2-6) e [Lez. 2.7](#/teoria/2-7).

## Quando serve {#quando}

- Hit rate della TLB e tempi di TLB e RAM, da cui si chiede un tempo medio (o l'hit rate che serve): [EMAT](#/guide/tlb/tlb-emat).
- Bit dell'indirizzo, dimensione di pagina e PTE, e si chiedono livelli, bit del livello esterno o memoria delle tabelle: [multilivello](#/guide/tlb/tlb-multilivello).
- Un programma legge un array e si contano i miss della TLB: [array](#/guide/tlb/tlb-array).
- Voci della TLB e dimensione della pagina, e si chiede quanta memoria è coperta: [copertura](#/guide/tlb/tlb-copertura).
- Compare una frequenza di page fault e il tempo per servirlo: [EAT con fault](#/guide/tlb/vm-eat).

Convenzioni: i tempi sono in ns; unità binarie per le dimensioni; punto decimale nei numeri.

## EMAT con TLB {#tlb-emat}

### Procedura

1. Scrivi i dati: t<sub>TLB</sub>, t<sub>M</sub>, hit rate h (da percentuale a frazione) e numero di livelli L della page table (L = 1 se non detto).
2. Costo di un **hit**: t<sub>TLB</sub> + t<sub>M</sub> (ricerca in TLB + accesso al dato).
3. Costo di un **miss**: t<sub>TLB</sub> + (L + 1) · t<sub>M</sub> (ricerca in TLB, L accessi alla page table in RAM, accesso al dato).
4. **EMAT = h · hit + (1 − h) · miss.**
5. Se chiedono l'hit rate per un EMAT obiettivo, inverti: h = (miss − EMAT) / (miss − hit).
6. Verifica che il risultato sia compreso tra il costo dell'hit e quello del miss.

Convenzione d'esame: la TLB si consulta sempre prima; nessun page fault; l'aggiornamento della TLB non costa tempo.

### Esempio svolto

t<sub>TLB</sub> = 10 ns, t<sub>M</sub> = 90 ns.

**Un livello, h = 95 %.** Hit = 10 + 90 = 100 ns. Miss = 10 + 2 · 90 = 190 ns. EMAT = 0.95 · 100 + 0.05 · 190 = **104.5 ns**.

**Tre livelli, h = 95 %.** Il miss ora costa 10 + 4 · 90 = **370 ns**; EMAT = 0.95 · 100 + 0.05 · 370 = **113.5 ns**.

**Tre livelli, h = 90 %.** EMAT = 0.9 · 100 + 0.1 · 370 = **127 ns**.

**Inverso.** Con tre livelli si vuole EMAT = 127 ns: h = (370 − 127) / (370 − 100) = 243 / 270 = 0.9, cioè **90 %**.

### Errori tipici

Valori calcolati per tre livelli e h = 90 %.

- **Dimenticare l'accesso al dato** nel miss (t<sub>TLB</sub> + L · t<sub>M</sub>): 118 ns.
- **Dimenticare la ricerca nella TLB**: 117 ns.
- **Scambiare h e 1 − h**: 343 ns, più del costo stesso del miss, quindi impossibile.
- **Usare la formula a un livello** ignorando gli altri: 109 ns.
- **Calcolare il miss rate** invece dell'hit rate nella domanda inversa: 10 % invece di 90 %.
- **Stesso valore, altra unità**: 127 ns sono 0.127 µs; converti tutto nella stessa unità prima di calcolare e rispondi in quella richiesta.

## Page table multilivello {#tlb-multilivello}

### Procedura

1. Offset in bit = log<sub>2</sub>(pagina); VPN in bit = bit dell'indirizzo − offset.
2. **Entry per pagina** = dimensione pagina / dimensione PTE. Ogni tabella occupa una pagina.
3. **Bit di un livello pieno** = log<sub>2</sub>(entry per pagina).
4. **Livelli** = ⌈bit VPN / bit di un livello pieno⌉ (arrotondamento **per eccesso**).
5. I livelli interni usano tutti i bit possibili; il livello più esterno usa il **resto**: bit VPN − (livelli − 1) · bit pieni.
6. Memoria con N pagine contigue da 0: dal livello foglia verso l'alto, tabelle = ⌈pagine / entry per pagina⌉; il livello esterno è sempre 1 tabella. Totale = numero di tabelle · dimensione pagina.
7. Confronta con la tabella lineare: 2<sup>bit VPN</sup> · PTE.

### Esempio svolto

Indirizzi a 40 bit, pagine da 4 KiB, PTE da 8 byte; ogni tabella occupa una pagina.

1. Offset = 12 bit; VPN = 40 − 12 = **28 bit**.
2. Entry per pagina = 4096 / 8 = **512**; un livello pieno usa **9 bit**.
3. Livelli = ⌈28 / 9⌉ = **4**.
4. Bit per livello, dal più esterno: **1**, 9, 9, 9 (28 − 3 · 9 = 1).
5. Tabella lineare: 2<sup>28</sup> · 8 B = **2 GiB**.
6. Un processo usa **1500 pagine contigue** da 0: tabelle foglia ⌈1500 / 512⌉ = **3**; livello sopra ⌈3 / 512⌉ = 1; poi 1 e 1. Tabelle per livello, dall'esterno: 1, 1, 1, 3 → **6 tabelle · 4 KiB = 24 KiB**, contro i 2 GiB della lineare.

Per il tempo, un miss della TLB costa ora L + 1 = 5 accessi alla RAM: vedi [EMAT](#/guide/tlb/tlb-emat).

### Errori tipici

- **Arrotondare per difetto** i livelli: ⌊28 / 9⌋ = 3 lascia 1 bit senza livello.
- **Dividere tutti i bit dell'indirizzo** (offset compreso): ⌈40 / 9⌉ = 5 livelli.
- **Assumere pieno anche il livello esterno** (9 bit invece di 1).
- **Contare solo le tabelle foglia**: 3 · 4 KiB = 12 KiB.
- **Dimenticare la tabella esterna**: 20 KiB invece di 24 KiB.
- **Contare solo le PTE usate** (1500 · 8 = 12000 B): ogni tabella occupa una pagina intera.
- **Rispondere con la tabella lineare** (2 GiB) quando la domanda è sulla multilivello.

## TLB su un array {#tlb-array}

### Procedura

1. Elementi per pagina = dimensione pagina / dimensione elemento.
2. Trova la pagina del primo elemento (indirizzo base div pagina) e quella dell'ultimo; con passo 1 le pagine toccate sono tutte quelle tra le due, **contando l'allineamento** (la prima pagina può essere già iniziata).
3. TLB inizialmente vuota e abbastanza capiente: **un miss per ogni pagina distinta**, il resto sono hit. Hit = accessi − miss; hit rate = hit / accessi.
4. Con passo (stride) maggiore: calcola l'indirizzo di ogni lettura (base + i · passo · dimensione elemento) e la sua pagina.
5. Con più scansioni e TLB piccola (LRU): se le pagine distinte superano le entry, quando si ripassa le più vecchie sono già state espulse e si rifanno miss; altrimenti la seconda scansione è tutta hit.

### Esempio svolto

**Scansione lineare.** Array di elementi da 8 byte che parte dall'indirizzo 84992 (= 0x14C00), pagine da 4096 byte; si leggono in ordine 1000 elementi, TLB vuota e capiente.

- Elementi per pagina = 4096 / 8 = 512. Il primo elemento sta nella pagina 20 (84992 div 4096), a offset 3072: ne restano 128 in quella pagina.
- Gli altri 872 elementi occupano la pagina 21 (512) e la pagina 22 (360): pagine distinte = **3**.
- Miss = **3**, hit = 1000 − 3 = **997**, hit rate = 997 / 1000 = **99.7 %**.

**Passo grande, due scansioni.** Si legge un elemento ogni 512 (cioè ogni 4096 byte, quindi uno per pagina) per 6 letture da base 0, e la scansione è ripetuta 2 volte; LRU.

- TLB da **4 entry**: 6 pagine distinte superano la capienza; ogni lettura trova la sua pagina già espulsa → **12 miss**, 0 hit.
- TLB da **6 entry**: la seconda scansione trova tutte le pagine → **6 miss**, **6 hit**, hit rate **50 %**.

### Errori tipici

- **Ignorare l'allineamento**: dividere i 8000 byte per la pagina e arrotondare per eccesso dà 2 pagine invece di 3.
- **Un miss per ogni accesso**: gli elementi della stessa pagina condividono la entry.
- **Contare solo la prima scansione**, o assumere che ogni scansione rifaccia tutti i miss anche con TLB capiente.
- **Ignorare la capienza limitata**: con 4 entry e LRU si ottengono 12 miss, non 6.
- **Scambiare hit e miss**, oppure **hit rate e miss rate** (0.3 % al posto di 99.7 %).
- **Errore di uno** sul numero di pagine distinte.

## Copertura della TLB {#tlb-copertura}

### Procedura

1. Copertura (o *reach*) = numero di voci × dimensione della pagina.
2. Con le potenze di due si **sommano gli esponenti**: 2<sup>e</sup> voci × 2<sup>p</sup> byte = 2<sup>e+p</sup> byte.
3. Per sapere quante voci servono: working set / dimensione della pagina.
4. Se ci sono voci separate per pagine normali e huge page, calcola le due coperture e sommale.
5. Per dire se un programma avrà molti miss, confronta il working set con la copertura: se è **più grande** e viene percorso ciclicamente, la TLB va in crisi.

### Esempio svolto

TLB con 128 voci; il programma scorre in ciclo 3 MiB di dati.

| Pagina | Copertura | Voci necessarie per 3 MiB | Esito |
| --- | --- | --- | --- |
| 4 KiB | 128 · 4 KiB = **512 KiB** | 768 | non basta: molti miss |
| 2 MiB | 128 · 2 MiB = **256 MiB** | 2 | basta: quasi solo hit |

Con 128 voci da 4 KiB **più** 16 voci per huge page da 2 MiB la copertura totale è 0.5 + 32 = **32.50 MiB**.

### Errori tipici

- Dividere per 8: la pagina è già espressa in byte.
- Confondere la copertura con il **tasso di hit**: la prima è una quantità di memoria.
- Dimenticare che una pagina usata anche solo in parte occupa comunque una voce intera.
- Sommare i numeri di voci invece delle due coperture quando le pagine hanno dimensioni diverse.

## EAT con page fault {#vm-eat}

### Procedura

1. Porta tutti i tempi nella **stessa unità** (di solito ns): 1 ms = 10<sup>6</sup> ns, 1 µs = 10<sup>3</sup> ns.
2. Ricava p, la probabilità di fault: «1 fault ogni n accessi» → p = 1/n; «x %» → p = x / 100.
3. **EAT = p · t<sub>fault</sub> + (1 − p) · t<sub>M</sub>.**
4. Per la massima frequenza di fault ammessa con rallentamento s (10 % → s = 0.1): p ≤ s · t<sub>M</sub> / (t<sub>fault</sub> − t<sub>M</sub>).
5. Se la frequenza va espressa «ogni milione di accessi», moltiplica p per 10<sup>6</sup>.

### Esempio svolto

t<sub>M</sub> = 100 ns; servire un page fault richiede 8 ms = 8000000 ns; un fault ogni 5000 accessi.

- p = 1/5000 = 0.0002.
- EAT = 0.0002 · 8000000 + 0.9998 · 100 = 1600 + 99.98 = **1699.98 ns**.

**Inverso.** Si accetta un rallentamento del 10 % rispetto a t<sub>M</sub>: p ≤ 0.1 · 100 / (8000000 − 100) = 10 / 7999900 ≈ 1.25 · 10<sup>-6</sup>, cioè circa **1.25 fault ogni milione di accessi**.

### Errori tipici

- **Non convertire i ms in ns**: con t<sub>fault</sub> = 8 si ottiene 99.98 ns, quasi uguale a t<sub>M</sub>.
- **Convertire in µs invece che in ns** (fattore 1000 di errore).
- **Scambiare p e 1 − p** nella formula.
- **Dimenticare il termine (1 − p) · t<sub>M</sub>**: restano 1600 ns.
- **Sommare t<sub>M</sub> intero** al termine di fault: 1700 ns, senza pesare con (1 − p).
- **Usare la percentuale come frazione**: lo 0.02 % è p = 0.0002, non 0.02.
- **Stesso valore, altra unità**: 1699.98 ns sono circa 1.7 µs; rispondi nell'unità richiesta.
