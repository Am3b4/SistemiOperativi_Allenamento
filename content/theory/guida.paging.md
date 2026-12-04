# Guida: Paginazione, indirizzi e dimensioni

Due famiglie di esercizi sulla paginazione: tradurre un indirizzo virtuale (VPN, offset, frame, indirizzo fisico) e calcolare dimensioni (bit, pagine, frame, page table). Teoria di riferimento: [Lez. 2.5](#/teoria/2-5) e, per la traduzione veloce, [Lez. 2.6](#/teoria/2-6).

## Quando serve {#quando}

- Ti danno un indirizzo virtuale, la dimensione della pagina e una page table (VPN → frame): vai a [traduzione di un indirizzo](#/guide/paging/pag-indirizzo).
- Ti chiedono quanti bit ha il VPN o l'offset, quante pagine o frame ci sono, quanto pesa la page table (di uno o più processi): vai a [dimensioni](#/guide/paging/pag-dimensioni).

Convenzioni: unità binarie (1 KiB = 1024 byte); indirizzi indirizzabili al byte; frame numerati da 0 e grandi quanto la pagina.

## Dall'indirizzo virtuale al fisico {#pag-indirizzo}

### Procedura

1. Prendi la dimensione della pagina P in **byte** (2 KiB = 2048).
2. Calcola **VPN = V div P** e **offset = V mod P** (divisione intera e resto). Controllo: VPN · P + offset = V.
3. Se P è una potenza di 2, VPN e offset sono due gruppi di bit dell'indirizzo: l'offset sono i log<sub>2</sub> P bit meno significativi. Se P non è potenza di 2 non si possono usare le maschere di bit: servono divisione e resto.
4. Cerca la VPN nella page table: ottieni il **frame**. Se la pagina non è valida, la risposta è page fault.
5. **Fisico = frame · P + offset.** L'offset non cambia nella traduzione.
6. Se la risposta richiede l'esadecimale, converti alla fine.

### Esempio svolto

Pagine da 2 KiB (2048 byte), indirizzo virtuale V = 9500. Page table del processo:

| VPN | Frame |
|---|---|
| 0 | 7 |
| 1 | 3 |
| 2 | 12 |
| 3 | 5 |
| 4 | 9 |
| 5 | 1 |

1. VPN = 9500 div 2048 = **4**; offset = 9500 mod 2048 = **1308** (controllo: 4 · 2048 + 1308 = 9500).
2. In binario a 16 bit V = 00100 10100011100: gli 11 bit bassi sono l'offset (2<sup>11</sup> = 2048), i 5 bit alti sono la VPN (00100 = 4).
3. La pagina 4 sta nel frame 9.
4. Fisico = 9 · 2048 + 1308 = **19740** (= 0x4D1C).

Pagina non potenza di 2: con P = 600 e V = 1745 si ha VPN = 2 e offset = 545 (1745 = 2 · 600 + 545), calcolati solo con divisione e resto.

### Errori tipici

- **Sommare il frame senza moltiplicarlo per P**: 9 + 1308 = 1317 invece di 19740.
- **Dimenticare l'offset**: rispondere con frame · P = 18432.
- **Sommare la VPN al posto dell'offset**: 18432 + 4 = 18436.
- **Restituire l'indirizzo virtuale** senza consultare la page table (9500).
- **Scambiare VPN e offset** (4 e 1308 letti al contrario) o contare l'offset dalla fine della pagina.
- **Stesso valore, altra unità**: usare 1 KB = 1000 byte al posto di 1 KiB = 1024. Con P = 2000, V = 9500 darebbe VPN 4, offset 1500 e fisico 19500 invece di 19740.
- **Numerare le pagine da 1** invece che da 0, o i frame da 1 quando il testo dice 0.

## Dimensioni: bit, pagine, frame, page table {#pag-dimensioni}

### Procedura

1. Offset in bit = log<sub>2</sub>(dimensione pagina). VPN in bit = bit dell'indirizzo virtuale − bit di offset.
2. **Pagine virtuali** = 2<sup>bit VPN</sup> (= entry della page table lineare). Sono lo spazio virtuale diviso la pagina, non i byte dello spazio.
3. **Frame** = memoria fisica / dimensione pagina. I bit del numero di frame sono log<sub>2</sub> dei frame; l'indirizzo fisico ha bit di frame + bit di offset.
4. **Page table lineare** = entry · dimensione PTE = 2<sup>bit VPN</sup> · PTE.
5. Con più processi, ognuno ha la propria tabella: moltiplica per il numero di processi.
6. Converti nell'unità binaria più grande che dà un intero (KiB, MiB, GiB) e controlla di non aver usato potenze di 10.

### Esempio svolto

Indirizzi virtuali a 36 bit, byte-addressable (spazio di 64 GiB), pagine da 8 KiB, PTE da 8 byte, memoria fisica di 2 GiB, 12 processi.

1. Offset = log<sub>2</sub> 8192 = **13 bit**; VPN = 36 − 13 = **23 bit**.
2. Pagine virtuali = 2<sup>23</sup> = **8388608**.
3. Frame = 2 GiB / 8 KiB = 2<sup>31</sup> / 2<sup>13</sup> = 2<sup>18</sup> = **262144**; il numero di frame usa 18 bit.
4. Page table lineare = 2<sup>23</sup> · 8 B = 2<sup>26</sup> B = **64 MiB**.
5. Per 12 processi: 12 · 64 MiB = **768 MiB**.

### Errori tipici

- **Scambiare VPN e offset** (13 bit al posto di 23 e viceversa) o rispondere con tutti i 36 bit.
- **Errore di uno su log<sub>2</sub>** della pagina (12 o 14 bit di offset).
- **Pagine e frame confusi**: 8388608 sono le pagine virtuali, 262144 i frame fisici.
- **Un byte per entry**: 8388608 B = 8 MiB invece di 64 MiB; manca il fattore PTE.
- **2<sup>offset</sup> entry al posto di 2<sup>VPN</sup>**: 8192 · 8 B = 64 KiB invece di 64 MiB.
- **Dimenticare il numero di processi**: 64 MiB invece di 768 MiB.
- **Stesso valore, altra unità**: 64 MiB sono circa 67.1 MB decimali e 768 MiB circa 805.3 MB; le risposte d'esame usano KiB/MiB/GiB, non KB/MB/GB.
